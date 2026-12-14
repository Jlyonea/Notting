import { getBodyBlocks } from './bodyBlocks';
import { loadDocxPackage } from './docxPackage';
import { WORD_NS } from './namespaces';
import { addPreviewMarkers, createPreviewBase64, PREVIEW_MARKER_PREFIX } from './previewMarkers';
import { createTestDocx, paragraphXml, TEST_SECTION_PROPERTIES } from './testing/createTestDocx';
import { findElements, getChildElements } from './xml';

function base64ToBytes(base64: string): Uint8Array {
  return Uint8Array.from(atob(base64), (character) => character.charCodeAt(0));
}

describe('previewMarkers', () => {
  it('should insert the marker right after the paragraph properties when the paragraph has them', async () => {
	const paragraph = '<w:p><w:pPr><w:jc w:val="center"/></w:pPr><w:r><w:t>Title</w:t></w:r></w:p>';
	const { document } = await loadDocxPackage(await createTestDocx(paragraph));

	addPreviewMarkers(document);

	const children = getChildElements(getBodyBlocks(document)[0]);
	expect(children.map((child) => child.localName)).toEqual(['pPr', 'bookmarkStart', 'r']);
	expect(children[1].getAttributeNS(WORD_NS, 'name')).toBe(`${PREVIEW_MARKER_PREFIX}0`);
  });

  it('should place the table marker in the first cell paragraph when the block is a table', async () => {
	const table = `<w:tbl><w:tr><w:tc>${paragraphXml('Cell')}</w:tc></w:tr></w:tbl>`;
	const { document } = await loadDocxPackage(await createTestDocx(paragraphXml('Intro') + table));

	addPreviewMarkers(document);

	const tableMarkers = findElements(getBodyBlocks(document)[1], WORD_NS, 'bookmarkStart');
	expect(tableMarkers.map((marker) => marker.getAttributeNS(WORD_NS, 'name'))).toEqual([`${PREVIEW_MARKER_PREFIX}1`]);
  });

  it('should return a valid docx with one marker per block when creating the preview', async () => {
	const data = await createTestDocx(paragraphXml('First') + paragraphXml('Second') + TEST_SECTION_PROPERTIES);

	const preview = await loadDocxPackage(base64ToBytes(await createPreviewBase64(data)));

	expect(findElements(preview.document, WORD_NS, 'bookmarkStart')).toHaveLength(2);
  });

  it('should not change the original data when creating the preview', async () => {
	const data = await createTestDocx(paragraphXml('First'));

	await createPreviewBase64(data);

	const original = await loadDocxPackage(data);
	expect(findElements(original.document, WORD_NS, 'bookmarkStart')).toHaveLength(0);
  });
});
