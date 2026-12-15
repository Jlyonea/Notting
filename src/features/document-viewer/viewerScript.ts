import { SEARCH_CORE_SCRIPT } from '../search/searchCore';
import { FIT_ZOOM, MAX_ZOOM, MIN_ZOOM } from './zoom';

/**
 * Script that runs inside the WebView: renders the .docx with docx-preview, maps the preview
 * markers to body blocks and reports the tapped block (or empty line, or empty page area) to React Native.
 * It also searches the text,
 * shows the draft of the content being inserted, exports the rendered pages, prepares screenshots
 * and zooms the pages (pinch or buttons; 1 = the whole page width fits the screen).
 */
export function createViewerScript(markerPrefix: string): string {
  return `
(function () {
  ${SEARCH_CORE_SCRIPT}
  var MARKER_PREFIX = ${JSON.stringify(markerPrefix)};
  var BLOCK_INDEX_ATTRIBUTE = 'data-notting-index';
  var SELECTED_CLASS = 'notting-selected';
  var MATCH_CLASS = 'notting-match';
  var CURRENT_MATCH_CLASS = 'notting-match-current';
  var DRAFT_CLASS = 'notting-draft';
  var DRAFT_TARGET_CLASSES = ['notting-draft-delete', 'notting-draft-replaced', 'notting-draft-blank'];
  var INSERT_MARK_CLASSES = ['notting-insert-before', 'notting-insert-after'];
  var HIGHLIGHT_COLORS = { yellow: '#ffff00', green: '#00ff00', cyan: '#00ffff', magenta: '#ff00ff' };
  // About 0.125 inch, the space Word leaves between a floating image and the text beside it.
  var FLOAT_LEFT_MARGIN = '0 12px 6px 0';
  var FLOAT_RIGHT_MARGIN = '0 0 6px 12px';
  var FIT_ZOOM = ${FIT_ZOOM};
  var MIN_ZOOM = ${MIN_ZOOM};
  var MAX_ZOOM = ${MAX_ZOOM};
  var container = document.getElementById('container');
  var selectedBlock = null;
  var searchQuery = '';
  var searchGroups = [];
  var searchIndex = -1;
  var savedScrollX = 0;
  var savedScrollY = 0;
  var savedZoom = 1;
  var fitScale = 1;
  var userZoom = 1;
  var pinch = null;

  function post(message) {
	window.ReactNativeWebView.postMessage(JSON.stringify(message));
  }

  function base64ToBytes(base64) {
	var binary = atob(base64);
	var bytes = new Uint8Array(binary.length);
	for (var i = 0; i < binary.length; i++) {
	  bytes[i] = binary.charCodeAt(i);
	}
	return bytes;
  }

  function findBlockElement(marker) {
	var node = marker;
	while (node.parentElement && node.parentElement.tagName !== 'ARTICLE') {
	  node = node.parentElement;
	}
	if (node.parentElement) {
	  return node;
	}
	return marker.closest('table') || marker.closest('p');
  }

  function indexBlocks() {
	var markers = container.querySelectorAll('span[id^="' + MARKER_PREFIX + '"]');
	for (var i = 0; i < markers.length; i++) {
	  var marker = markers[i];
	  var index = parseInt(marker.id.substring(MARKER_PREFIX.length), 10);
	  var block = findBlockElement(marker);
	  if (block && !isNaN(index) && !block.hasAttribute(BLOCK_INDEX_ATTRIBUTE)) {
		block.setAttribute(BLOCK_INDEX_ATTRIBUTE, String(index));
	  }
	}
  }

  // docx-preview floats images that have text beside them, but ignores the space around them and the
  // break at the end of the paragraph that sends the next blocks below the image (w:clear).
  function fixFloatingImages() {
	var paragraphs = container.querySelectorAll('p');
	for (var i = 0; i < paragraphs.length; i++) {
	  var paragraph = paragraphs[i];
	  var hasFloatingImage = false;
	  var drawings = paragraph.querySelectorAll('div');
	  for (var j = 0; j < drawings.length; j++) {
		var side = drawings[j].style.cssFloat;
		if (side === 'left' || side === 'right') {
		  hasFloatingImage = true;
		  drawings[j].style.margin = side === 'left' ? FLOAT_LEFT_MARGIN : FLOAT_RIGHT_MARGIN;
		}
	  }
	  var elements = paragraph.querySelectorAll('*');
	  var last = elements[elements.length - 1];
	  if (hasFloatingImage && last && last.tagName === 'BR') {
		var clearer = document.createElement('span');
		clearer.style.display = 'block';
		clearer.style.clear = 'both';
		last.parentNode.insertBefore(clearer, last.nextSibling);
	  }
	}
  }

  // Width of the widest page (or table wider than its page) plus the wrapper padding, at zoom 1.
  function measureContentWidth() {
	var wrapper = container.firstElementChild;
	if (!wrapper) {
	  return 0;
	}
	var pages = wrapper.querySelectorAll('section.docx');
	if (pages.length === 0) {
	  return wrapper.scrollWidth;
	}
	var widest = 0;
	for (var i = 0; i < pages.length; i++) {
	  widest = Math.max(widest, pages[i].offsetWidth, pages[i].scrollWidth);
	}
	var style = window.getComputedStyle(wrapper);
	return widest + (parseFloat(style.paddingLeft) || 0) + (parseFloat(style.paddingRight) || 0);
  }

  function clampZoom(value) {
	return Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, value || FIT_ZOOM));
  }

  function applyZoom() {
	container.style.zoom = String(fitScale * userZoom);
  }

  function fitToWidth() {
	container.style.zoom = '1';
	var width = measureContentWidth();
	fitScale = width > 0 ? Math.min(1, window.innerWidth / width) : 1;
	applyZoom();
  }

  // Changes the zoom keeping the document point under (clientX, clientY) at the same place on the screen.
  function setZoom(value, clientX, clientY) {
	var next = clampZoom(value);
	var oldScale = fitScale * userZoom;
	var newScale = fitScale * next;
	var pointX = (window.scrollX + clientX) / oldScale;
	var pointY = (window.scrollY + clientY) / oldScale;
	userZoom = next;
	applyZoom();
	window.scrollTo(pointX * newScale - clientX, pointY * newScale - clientY);
	post({ type: 'zoomChanged', zoom: userZoom });
  }

  function touchDistance(touches) {
	var dx = touches[0].clientX - touches[1].clientX;
	var dy = touches[0].clientY - touches[1].clientY;
	return Math.sqrt(dx * dx + dy * dy);
  }

  // Pinch: the body is scaled with a transform while the fingers move (smooth), then the real zoom is applied once.
  document.addEventListener('touchstart', function (event) {
	if (event.touches.length !== 2) {
	  return;
	}
	var distance = touchDistance(event.touches);
	if (!distance) {
	  return;
	}
	var midX = (event.touches[0].clientX + event.touches[1].clientX) / 2;
	var midY = (event.touches[0].clientY + event.touches[1].clientY) / 2;
	pinch = { distance: distance, startZoom: userZoom, ratio: 1, midX: midX, midY: midY };
	document.body.style.transformOrigin = (window.scrollX + midX) + 'px ' + (window.scrollY + midY) + 'px';
  }, { passive: true });

  document.addEventListener('touchmove', function (event) {
	if (!pinch || event.touches.length !== 2) {
	  return;
	}
	event.preventDefault();
	var target = clampZoom(pinch.startZoom * touchDistance(event.touches) / pinch.distance);
	pinch.ratio = target / pinch.startZoom;
	document.body.style.transform = 'scale(' + pinch.ratio + ')';
  }, { passive: false });

  function endPinch(event) {
	if (!pinch || event.touches.length >= 2) {
	  return;
	}
	var finished = pinch;
	pinch = null;
	document.body.style.transform = '';
	document.body.style.transformOrigin = '';
	if (Math.abs(finished.ratio - 1) > 0.01) {
	  setZoom(finished.startZoom * finished.ratio, finished.midX, finished.midY);
	}
  }

  document.addEventListener('touchend', endPinch);
  document.addEventListener('touchcancel', endPinch);

  window.nottingZoomTo = function (value) {
	setZoom(value, window.innerWidth / 2, window.innerHeight / 2);
  };

  window.nottingZoomReset = function () {
	setZoom(FIT_ZOOM, 0, window.innerHeight / 2);
  };

  function scrollToBlock(blockIndex) {
	if (blockIndex === null || blockIndex === undefined) {
	  return;
	}
	var block = container.querySelector('[' + BLOCK_INDEX_ATTRIBUTE + '="' + blockIndex + '"]');
	if (block) {
	  block.scrollIntoView({ block: 'center' });
	}
  }

  function clearSelectedBlock() {
	if (selectedBlock) {
	  selectedBlock.classList.remove(SELECTED_CLASS);
	  INSERT_MARK_CLASSES.forEach(function (className) {
		selectedBlock.classList.remove(className);
	  });
	  selectedBlock = null;
	}
  }

  // An empty line: a paragraph with no text, picture or break, where the user can write directly.
  function isBlankBlock(block) {
	return block.tagName === 'P' && !(block.textContent || '').trim() && !block.querySelector('img, svg, canvas, object, br');
  }

  // A tap on the empty part of a page (side margins, space after the last paragraph) points to the nearest body block.
  function findNearestBlock(page, clientY) {
	var blocks = page.querySelectorAll('[' + BLOCK_INDEX_ATTRIBUTE + ']');
	if (blocks.length === 0) {
	  return null;
	}
	var above = null;
	for (var i = 0; i < blocks.length; i++) {
	  if (blocks[i].getBoundingClientRect().top > clientY) {
		break;
	  }
	  above = blocks[i];
	}
	return above ? { block: above, position: 'after' } : { block: blocks[0], position: 'before' };
  }

  container.addEventListener('click', function (event) {
	var target = event.target;
	if (!target || !target.closest || target.closest('.' + DRAFT_CLASS)) {
	  return;
	}
	var block = target.closest('[' + BLOCK_INDEX_ATTRIBUTE + ']');
	var position = null;
	if (!block) {
	  var page = target.closest('section.docx');
	  var nearest = page ? findNearestBlock(page, event.clientY) : null;
	  if (!nearest) {
		return;
	  }
	  block = nearest.block;
	  position = nearest.position;
	}
	var isBlank = isBlankBlock(block);
	clearSelectedBlock();
	selectedBlock = block;
	if (position && !isBlank) {
	  block.classList.add(position === 'before' ? 'notting-insert-before' : 'notting-insert-after');
	} else {
	  position = null;
	  block.classList.add(SELECTED_CLASS);
	}
	post({
	  type: 'blockSelected',
	  blockIndex: Number(block.getAttribute(BLOCK_INDEX_ATTRIBUTE)),
	  previewText: (block.textContent || '').replace(/\\s+/g, ' ').trim().slice(0, 120),
	  isBlank: isBlank,
	  position: position,
	  isImage: !position && !!target.closest('img')
	});
  });

  window.nottingClearSelection = function () {
	clearSelectedBlock();
  };

  window.nottingRender = function (base64, focusBlockIndex) {
	selectedBlock = null;
	searchGroups = [];
	searchIndex = -1;
	container.innerHTML = '';
	docx.renderAsync(base64ToBytes(base64), container, null, {
	  inWrapper: true,
	  useBase64URL: true,
	  ignoreLastRenderedPageBreak: true,
	  renderComments: false
	}).then(function () {
	  indexBlocks();
	  fixFloatingImages();
	  fitToWidth();
	  scrollToBlock(focusBlockIndex);
	  if (searchQuery) {
		runSearch(searchQuery, false);
	  }
	  post({ type: 'rendered' });
	}).catch(function (error) {
	  post({ type: 'error', message: String((error && error.message) || error) });
	});
  };

  // ---- Search ----

  function unwrapMatches() {
	var marks = container.querySelectorAll('mark.' + MATCH_CLASS);
	for (var i = 0; i < marks.length; i++) {
	  var mark = marks[i];
	  var parent = mark.parentNode;
	  while (mark.firstChild) {
		parent.insertBefore(mark.firstChild, mark);
	  }
	  parent.removeChild(mark);
	  parent.normalize();
	}
	searchGroups = [];
	searchIndex = -1;
  }

  function collectTextNodes() {
	var nodes = [];
	var walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT, {
	  acceptNode: function (node) {
		var parent = node.parentNode;
		if (!parent || parent.nodeName === 'STYLE' || parent.nodeName === 'SCRIPT') {
		  return NodeFilter.FILTER_REJECT;
		}
		if (parent.closest && parent.closest('.' + DRAFT_CLASS)) {
		  return NodeFilter.FILTER_REJECT;
		}
		return NodeFilter.FILTER_ACCEPT;
	  }
	});
	while (walker.nextNode()) {
	  nodes.push(walker.currentNode);
	}
	return nodes;
  }

  function wrapPiece(node, start, end) {
	var target = node;
	if (start > 0) {
	  target = target.splitText(start);
	}
	if (end - start < target.nodeValue.length) {
	  target.splitText(end - start);
	}
	var mark = document.createElement('mark');
	mark.className = MATCH_CLASS;
	target.parentNode.insertBefore(mark, target);
	mark.appendChild(target);
	return mark;
  }

  function postSearchResult() {
	post({ type: 'searchResult', total: searchGroups.length, current: searchIndex + 1 });
  }

  function showMatch(index, shouldScroll) {
	if (searchIndex >= 0 && searchGroups[searchIndex]) {
	  searchGroups[searchIndex].forEach(function (mark) { mark.classList.remove(CURRENT_MATCH_CLASS); });
	}
	searchIndex = index;
	var group = searchGroups[index];
	if (group) {
	  group.forEach(function (mark) { mark.classList.add(CURRENT_MATCH_CLASS); });
	  if (shouldScroll) {
		group[0].scrollIntoView({ block: 'center' });
	  }
	}
	postSearchResult();
  }

  function runSearch(query, shouldScroll) {
	unwrapMatches();
	searchQuery = query;
	var nodes = collectTextNodes();
	var starts = [];
	var text = '';
	for (var i = 0; i < nodes.length; i++) {
	  starts.push(text.length);
	  text += nodes[i].nodeValue;
	}
	var matches = nottingFindMatches(text, query, 500);
	var groups = [];
	// Wraps from the last match backwards, so splitting a text node never moves the earlier offsets.
	for (var m = matches.length - 1; m >= 0; m--) {
	  var matchStart = matches[m][0];
	  var matchEnd = matches[m][1];
	  var marks = [];
	  for (var n = nodes.length - 1; n >= 0; n--) {
		var nodeStart = starts[n];
		var nodeEnd = nodeStart + nodes[n].nodeValue.length;
		if (nodeEnd <= matchStart || nodeStart >= matchEnd || nodeEnd === nodeStart) {
		  continue;
		}
		var localStart = Math.max(matchStart, nodeStart) - nodeStart;
		var localEnd = Math.min(matchEnd, nodeEnd) - nodeStart;
		marks.unshift(wrapPiece(nodes[n], localStart, localEnd));
	  }
	  groups.unshift(marks);
	}
	searchGroups = groups;
	if (groups.length > 0) {
	  showMatch(0, shouldScroll);
	} else {
	  searchIndex = -1;
	  postSearchResult();
	}
  }

  window.nottingSearch = function (query) {
	runSearch(String(query || ''), true);
  };

  window.nottingSearchStep = function (delta) {
	if (searchGroups.length === 0) {
	  return;
	}
	var total = searchGroups.length;
	showMatch((searchIndex + delta + total) % total, true);
  };

  window.nottingSearchClear = function () {
	unwrapMatches();
	searchQuery = '';
  };

  // ---- Draft preview ----

  function clearDraft() {
	var drafts = container.querySelectorAll('.' + DRAFT_CLASS);
	for (var i = 0; i < drafts.length; i++) {
	  drafts[i].parentNode.removeChild(drafts[i]);
	}
	DRAFT_TARGET_CLASSES.forEach(function (className) {
	  var targets = container.querySelectorAll('.' + className);
	  for (var j = 0; j < targets.length; j++) {
		targets[j].classList.remove(className);
	  }
	});
  }

  function createDraftElement(draft, block) {
	var element = document.createElement('div');
	element.className = DRAFT_CLASS;
	var label = document.createElement('div');
	label.className = 'notting-draft-label';
	label.textContent = draft.mode === 'edit' ? 'Prévia da edição' : 'Prévia';
	element.appendChild(label);
	var image = null;
	if (draft.imageUri) {
	  image = document.createElement('img');
	  image.className = 'notting-draft-image';
	  image.src = draft.imageUri;
	  image.style.width = Math.round((draft.imageWidthRatio || 1) * 100) + '%';
	  var imageMargins = { left: '0 auto 0 0', right: '0 0 0 auto' };
	  image.style.margin = imageMargins[draft.imageAlignment] || '0 auto';
	}
	var paragraph = null;
	if (draft.text) {
	  paragraph = document.createElement('p');
	  if (draft.mode === 'edit' && block.tagName === 'P') {
		// Keeps the paragraph look (alignment, font) but not the preview marks: the original is shown struck through.
		paragraph.className = block.className;
		[SELECTED_CLASS].concat(DRAFT_TARGET_CLASSES, INSERT_MARK_CLASSES).forEach(function (className) {
		  paragraph.classList.remove(className);
		});
		paragraph.setAttribute('style', block.getAttribute('style') || '');
	  }
	  paragraph.classList.add('notting-draft-text');
	  if (draft.textAlignment) {
		paragraph.style.textAlign = draft.textAlignment;
	  }
	  var span = document.createElement('span');
	  span.textContent = draft.text;
	  var style = draft.style || {};
	  if (style.bold) {
		span.style.fontWeight = 'bold';
	  }
	  if (style.color) {
		span.style.color = '#' + style.color;
	  }
	  if (style.highlight && HIGHLIGHT_COLORS[style.highlight]) {
		span.style.backgroundColor = HIGHLIGHT_COLORS[style.highlight];
	  }
	  paragraph.appendChild(span);
	}
	var parts = draft.textPlacement === 'above' ? [paragraph, image] : [image, paragraph];
	if (draft.textPlacement === 'beside' && image && paragraph) {
	  // Same layout as the saved Word file: the image floats and the text flows next to it.
	  var side = draft.imageAlignment === 'right' ? 'right' : 'left';
	  image.style.cssFloat = side;
	  image.style.margin = side === 'left' ? FLOAT_LEFT_MARGIN : FLOAT_RIGHT_MARGIN;
	  var clearer = document.createElement('div');
	  clearer.style.clear = 'both';
	  parts.push(clearer);
	}
	parts.forEach(function (part) {
	  if (part) {
		element.appendChild(part);
	  }
	});
	return element;
  }

  window.nottingShowDraft = function (draft) {
	clearDraft();
	if (!draft) {
	  return;
	}
	var block = container.querySelector('[' + BLOCK_INDEX_ATTRIBUTE + '="' + draft.blockIndex + '"]');
	if (!block || !block.parentNode) {
	  return;
	}
	if (draft.mode === 'delete') {
	  block.classList.add('notting-draft-delete');
	  block.scrollIntoView({ block: 'nearest' });
	  return;
	}
	if (draft.mode === 'edit') {
	  block.classList.add('notting-draft-replaced');
	}
	// The text attached to an image is replaced together with it; the preview goes after the last of the two.
	var linked = draft.mode === 'edit' && draft.linkedBlockIndex != null
	  ? container.querySelector('[' + BLOCK_INDEX_ATTRIBUTE + '="' + draft.linkedBlockIndex + '"]')
	  : null;
	if (linked) {
	  linked.classList.add('notting-draft-replaced');
	}
	if (!draft.text && !draft.imageUri) {
	  return;
	}
	var element = createDraftElement(draft, linked || block);
	var anchor = linked && linked.parentNode === block.parentNode && draft.linkedBlockIndex > draft.blockIndex ? linked : block;
	var insertBefore = draft.mode === 'insert' && (draft.position === 'before' || draft.replaceBlank);
	anchor.parentNode.insertBefore(element, insertBefore ? anchor : anchor.nextSibling);
	if (draft.mode === 'insert' && draft.replaceBlank) {
	  block.classList.add('notting-draft-blank');
	}
	element.scrollIntoView({ block: 'nearest' });
  };

  // ---- Export and capture ----

  function parsePoints(value, fallback) {
	var match = /([0-9.]+)pt/.exec(value || '');
	return match ? parseFloat(match[1]) : fallback;
  }

  window.nottingExportHtml = function () {
	var clone = container.cloneNode(true);
	var drafts = clone.querySelectorAll('.' + DRAFT_CLASS);
	for (var i = 0; i < drafts.length; i++) {
	  drafts[i].parentNode.removeChild(drafts[i]);
	}
	var marks = clone.querySelectorAll('mark.' + MATCH_CLASS);
	for (var j = 0; j < marks.length; j++) {
	  var mark = marks[j];
	  while (mark.firstChild) {
		mark.parentNode.insertBefore(mark.firstChild, mark);
	  }
	  mark.parentNode.removeChild(mark);
	}
	var classes = [SELECTED_CLASS].concat(DRAFT_TARGET_CLASSES, INSERT_MARK_CLASSES);
	classes.forEach(function (className) {
	  var elements = clone.querySelectorAll('.' + className);
	  for (var k = 0; k < elements.length; k++) {
		elements[k].classList.remove(className);
	  }
	});
	var page = container.querySelector('section.docx');
	post({
	  type: 'exportHtml',
	  html: clone.innerHTML,
	  widthPt: parsePoints(page && page.style.width, 612),
	  heightPt: parsePoints(page && (page.style.minHeight || page.style.height), 792)
	});
  };

  // The thumbnail always shows the whole page width, whatever zoom the user chose.
  window.nottingPrepareCapture = function () {
	savedScrollX = window.scrollX;
	savedScrollY = window.scrollY;
	savedZoom = userZoom;
	userZoom = FIT_ZOOM;
	applyZoom();
	document.body.classList.add('notting-capturing');
	window.scrollTo(0, 0);
	requestAnimationFrame(function () {
	  requestAnimationFrame(function () {
		post({ type: 'captureReady' });
	  });
	});
  };

  window.nottingFinishCapture = function () {
	document.body.classList.remove('notting-capturing');
	userZoom = savedZoom;
	applyZoom();
	window.scrollTo(savedScrollX, savedScrollY);
  };

  window.nottingSetBackground = function (color) {
	document.documentElement.style.setProperty('--notting-background', color);
  };

  // The keyboard and the action panel shrink the page area: keeps the spot being edited in view.
  function keepActiveSpotInView() {
	var active = container.querySelector('.' + DRAFT_CLASS) || container.querySelector('.' + SELECTED_CLASS);
	if (active) {
	  active.scrollIntoView({ block: 'nearest' });
	}
  }

  window.addEventListener('resize', function () {
	fitToWidth();
	keepActiveSpotInView();
  });
  post({ type: 'ready' });
})();
`;
}
