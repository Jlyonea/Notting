import { getBodyBlocks } from './bodyBlocks';
import { getBody, loadDocxPackage } from './docxPackage';
import { insertContent } from './insertContent';
import { WORD_DRAWING_NS } from './namespaces';
import { createTestDocx, paragraphXml, TEST_PNG_BYTES, TEST_SECTION_PROPERTIES } from './testing/createTestDocx';
import { findElements, getChildElements } from './xml';

async function readBlockTexts(data: Uint8Array): Promise<string[]> {
  const { document } = await loadDocxPackage(data);
  return getBodyBlocks(document).map((block) => block.textContent ?? '');
}

const TEST_IMAGE = { data: TEST_PNG_BYTES, extension: 'png' as const, widthPx: 20, heightPx: 10 };

describe('insertContent', () => {
  it('should insert the text after the selected paragraph when the position is after', async () => {
	const data = await createTestDocx(paragraphXml('First') + paragraphXml('Second') + TEST_SECTION_PROPERTIES);

	const result = await insertContent(data, { blockIndex: 0, position: 'after', text: 'Note' });

	expect(await readBlockTexts(result.data)).toEqual(['First', 'Note', 'Second']);
	expect(result.firstInsertedIndex).toBe(1);
  });

  it('should insert the text before the selected paragraph when the position is before', async () => {
	const data = await createTestDocx(paragraphXml('First') + paragraphXml('Second'));

	const result = await insertContent(data, { blockIndex: 1, position: 'before', text: 'Note' });

	expect(await readBlockTexts(result.data)).toEqual(['First', 'Note', 'Second']);
	expect(result.firstInsertedIndex).toBe(1);
  });

  it('should keep the section properties as the last body element when inserting after the last paragraph', async () => {
	const data = await createTestDocx(paragraphXml('Only') + TEST_SECTION_PROPERTIES);

	const result = await insertContent(data, { blockIndex: 0, position: 'after', text: 'Note' });

	const { document } = await loadDocxPackage(result.data);
	expect(getChildElements(getBody(document)).pop()?.localName).toBe('sectPr');
  });

  it('should insert the image before the text when both are provided', async () => {
	const data = await createTestDocx(paragraphXml('First') + TEST_SECTION_PROPERTIES);

	const result = await insertContent(data, { blockIndex: 0, position: 'after', text: 'Caption', image: TEST_IMAGE });

	const { document } = await loadDocxPackage(result.data);
	const blocks = getBodyBlocks(document);
	expect(blocks).toHaveLength(3);
	expect(findElements(blocks[1], WORD_DRAWING_NS, 'inline')).toHaveLength(1);
	expect(blocks[2].textContent).toBe('Caption');
  });

  it('should throw when the block index is out of range', async () => {
	const data = await createTestDocx(paragraphXml('First'));

	await expect(insertContent(data, { blockIndex: 5, position: 'after', text: 'Note' })).rejects.toThrow(
	  'out of range',
	);
  });

  it('should throw when there is no text and no image', async () => {
	const data = await createTestDocx(paragraphXml('First'));

	await expect(insertContent(data, { blockIndex: 0, position: 'after', text: '   ' })).rejects.toThrow(
	  'Nothing to insert',
	);
  });
});
