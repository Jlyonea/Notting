import type { Document } from '@xmldom/xmldom';

import { getBodyBlocks } from './bodyBlocks';
import { loadDocxPackage, saveDocxPackageAsBase64 } from './docxPackage';
import { WORD_NS } from './namespaces';
import { createElement, findFirstElement, getChildElements } from './xml';

export const PREVIEW_MARKER_PREFIX = 'notting-block-';
const PREVIEW_MARKER_ID_OFFSET = 900000;

/**
 * Creates a preview copy of the document (base64) with a bookmark in each body block.
 * docx-preview renders bookmarks as <span id="name">, which lets the viewer map a tap to a block index.
 * The original document is never changed by this method.
 */
export async function createPreviewBase64(data: Uint8Array): Promise<string> {
  const docxPackage = await loadDocxPackage(data);
  addPreviewMarkers(docxPackage.document);
  return saveDocxPackageAsBase64(docxPackage);
}

export function addPreviewMarkers(document: Document): void {
  getBodyBlocks(document).forEach((block, index) => {
	const paragraph = block.localName === 'p' ? block : findFirstElement(block, WORD_NS, 'p');
	if (!paragraph) {
	  return;
	}

	const marker = createElement(document, 'w:bookmarkStart', {
	  'w:id': String(PREVIEW_MARKER_ID_OFFSET + index),
	  'w:name': `${PREVIEW_MARKER_PREFIX}${index}`,
	});
	const firstChild = getChildElements(paragraph)[0];
	const reference = firstChild && firstChild.localName === 'pPr' ? firstChild.nextSibling : paragraph.firstChild;
	paragraph.insertBefore(marker, reference);
  });
}
