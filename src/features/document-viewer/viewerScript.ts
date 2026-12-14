/**
 * Script that runs inside the WebView: renders the .docx with docx-preview, maps the preview
 * markers to body blocks and reports the tapped block to React Native.
 */
export function createViewerScript(markerPrefix: string): string {
  return `
(function () {
  var MARKER_PREFIX = ${JSON.stringify(markerPrefix)};
  var BLOCK_INDEX_ATTRIBUTE = 'data-notting-index';
  var SELECTED_CLASS = 'notting-selected';
  var container = document.getElementById('container');
  var selectedBlock = null;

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
	  post({ type: 'rendered' });
	}).catch(function (error) {
	  post({ type: 'error', message: String((error && error.message) || error) });
	});
  };

  window.addEventListener('resize', fitToWidth);
  post({ type: 'ready' });
})();
`;
}
