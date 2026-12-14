import { SEARCH_CORE_SCRIPT } from '../search/searchCore';

/**
 * Script that runs inside the WebView: renders the .docx with docx-preview, maps the preview
 * markers to body blocks and reports the tapped block to React Native. It also searches the text,
 * shows the draft of the content being inserted, exports the rendered pages and prepares screenshots.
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
  var DRAFT_TARGET_CLASSES = ['notting-draft-delete', 'notting-draft-replaced'];
  var HIGHLIGHT_COLORS = { yellow: '#ffff00', green: '#00ff00', cyan: '#00ffff', magenta: '#ff00ff' };
  var container = document.getElementById('container');
  var selectedBlock = null;
  var searchQuery = '';
  var searchGroups = [];
  var searchIndex = -1;
  var savedScrollY = 0;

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

  function fitToWidth() {
	container.style.zoom = '1';
	var wrapper = container.firstElementChild;
	if (!wrapper || !wrapper.scrollWidth) {
	  return;
	}
	var scale = Math.min(1, window.innerWidth / wrapper.scrollWidth);
	container.style.zoom = String(scale);
  }

  function scrollToBlock(blockIndex) {
	if (blockIndex === null || blockIndex === undefined) {
	  return;
	}
	var block = container.querySelector('[' + BLOCK_INDEX_ATTRIBUTE + '="' + blockIndex + '"]');
	if (block) {
	  block.scrollIntoView({ block: 'center' });
	}
  }

  container.addEventListener('click', function (event) {
	var target = event.target;
	if (target && target.closest && target.closest('.' + DRAFT_CLASS)) {
	  return;
	}
	var block = target && target.closest ? target.closest('[' + BLOCK_INDEX_ATTRIBUTE + ']') : null;
	if (!block) {
	  return;
	}
	if (selectedBlock) {
	  selectedBlock.classList.remove(SELECTED_CLASS);
	}
	selectedBlock = block;
	block.classList.add(SELECTED_CLASS);
	post({
	  type: 'blockSelected',
	  blockIndex: Number(block.getAttribute(BLOCK_INDEX_ATTRIBUTE)),
	  previewText: (block.textContent || '').replace(/\\s+/g, ' ').trim().slice(0, 120)
	});
  });

  window.nottingClearSelection = function () {
    if (selectedBlock) {
      selectedBlock.classList.remove(SELECTED_CLASS);
      selectedBlock = null;
    }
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
	label.textContent = draft.mode === 'edit' ? 'Prévia do novo texto' : 'Prévia';
	element.appendChild(label);
	if (draft.imageUri) {
	  var image = document.createElement('img');
	  image.className = 'notting-draft-image';
	  image.src = draft.imageUri;
	  image.style.width = Math.round((draft.imageWidthRatio || 1) * 100) + '%';
	  element.appendChild(image);
	}
	if (draft.text) {
	  var paragraph = document.createElement('p');
	  if (draft.mode === 'edit' && block.tagName === 'P') {
		paragraph.className = block.className;
		paragraph.setAttribute('style', block.getAttribute('style') || '');
	  }
	  paragraph.classList.add('notting-draft-text');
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
	  element.appendChild(paragraph);
	}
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
	if (!draft.text && !draft.imageUri) {
	  return;
	}
	var element = createDraftElement(draft, block);
	var insertBefore = draft.mode === 'insert' && draft.position === 'before';
	block.parentNode.insertBefore(element, insertBefore ? block : block.nextSibling);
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
	var classes = [SELECTED_CLASS].concat(DRAFT_TARGET_CLASSES);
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

  window.nottingPrepareCapture = function () {
	savedScrollY = window.scrollY;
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
	window.scrollTo(0, savedScrollY);
  };

  window.nottingSetBackground = function (color) {
	document.documentElement.style.setProperty('--notting-background', color);
  };

  window.addEventListener('resize', fitToWidth);
  post({ type: 'ready' });
})();
`;
}
