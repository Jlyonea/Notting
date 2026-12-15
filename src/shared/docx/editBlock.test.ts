import { getBodyBlocks } from './bodyBlocks';
import { getBody, loadDocxPackage } from './docxPackage';
import { deleteBlock, getBlockDetails, replaceParagraphText } from './editBlock';
import { MARKUP_COMPATIBILITY_NS, WORD_NS } from './namespaces';
import { createTestDocx, paragraphXml, TEST_SECTION_PROPERTIES } from './testing/createTestDocx';
import { findElements, getChildElements } from './xml';

const TABLE_XML = '<w:tbl><w:tr><w:tc><w:p><w:r><w:t>Cell</w:t></w:r></w:p></w:tc></w:tr></w:tbl>';
const DRAWING_RUN_XML = '<w:r><w:drawing><wp:inline><w:t>inside image</w:t></wp:inline></w:drawing></w:r>';
const CLEARING_BREAK_RUN_XML = '<w:r><w:br w:type="textWrapping" w:clear="all"/></w:r>';

async function readBlocks(data: Uint8Array) {
  const { document } = await loadDocxPackage(data);
  return getBodyBlocks(document);
}

describe('getBlockDetails', () => {
  it('should return the paragraph text with tabs and line breaks when the block is a paragraph', async () => {
	const data = await createTestDocx(
	  '<w:p><w:pPr><w:tabs><w:tab w:val="left" w:pos="100"/></w:tabs></w:pPr>' +
		'<w:r><w:t>A</w:t><w:tab/><w:t>B</w:t><w:br/><w:t>C</w:t></w:r></w:p>',
	);

	const details = await getBlockDetails(data, 0);

	expect(details).toEqual({ kind: 'paragraph', text: 'A\tB\nC', editRestriction: null, deleteRestriction: null });
  });

  it('should ignore the text inside images and alternate content when the paragraph has media', async () => {
	const data = await createTestDocx(
	  `<w:p><w:r><w:t>Before</w:t></w:r>${DRAWING_RUN_XML}` +
		`<mc:AlternateContent xmlns:mc="${MARKUP_COMPATIBILITY_NS}"><mc:Fallback><w:r><w:t>shape</w:t></w:r></mc:Fallback></mc:AlternateContent>` +
		'<w:r><w:t>After</w:t></w:r></w:p>',
	);

	expect((await getBlockDetails(data, 0)).text).toBe('BeforeAfter');
  });

  it('should not show the break that clears a floating image as a new line', async () => {
	const data = await createTestDocx(`<w:p>${DRAWING_RUN_XML}<w:r><w:t>Beside</w:t></w:r>${CLEARING_BREAK_RUN_XML}</w:p>`);

	expect((await getBlockDetails(data, 0)).text).toBe('Beside');
  });

  it('should not allow editing when the block is a table', async () => {
	const data = await createTestDocx(TABLE_XML + paragraphXml('End'));

	const details = await getBlockDetails(data, 0);

	expect(details.kind).toBe('table');
	expect(details.editRestriction).toBe('table');
	expect(details.deleteRestriction).toBeNull();
  });

  it('should not allow deleting when the paragraph holds a section break', async () => {
	const data = await createTestDocx(`<w:p><w:pPr>${TEST_SECTION_PROPERTIES}</w:pPr></w:p>` + paragraphXml('Next'));

	expect((await getBlockDetails(data, 0)).deleteRestriction).toBe('sectionBreak');
  });
});

describe('replaceParagraphText', () => {
  it('should replace the text keeping the paragraph properties and the first run formatting', async () => {
	const data = await createTestDocx(
	  '<w:p><w:pPr><w:pStyle w:val="Heading1"/></w:pPr><w:bookmarkStart w:id="0" w:name="mark"/>' +
		'<w:r><w:rPr><w:b/><w:color w:val="FF0000"/></w:rPr><w:t>Old</w:t></w:r>' +
		'<w:r><w:rPr><w:i/></w:rPr><w:t> text</w:t></w:r><w:bookmarkEnd w:id="0"/></w:p>',
	);

	const result = await replaceParagraphText(data, 0, 'New\ttext');

	const paragraph = (await readBlocks(result.data))[0];
	expect(getChildElements(paragraph).map((child) => child.localName)).toEqual(['pPr', 'bookmarkStart', 'r', 'bookmarkEnd']);
	const run = findElements(paragraph, WORD_NS, 'r')[0];
	expect(getChildElements(getChildElements(run)[0]).map((child) => child.localName)).toEqual(['b', 'color']);
	expect(paragraph.textContent).toBe('Newtext');
	expect(findElements(paragraph, WORD_NS, 'tab')).toHaveLength(1);
	expect(result.focusIndex).toBe(0);
  });

  it('should keep the images when the paragraph has text and a drawing', async () => {
	const data = await createTestDocx(`<w:p><w:r><w:t>Old</w:t></w:r>${DRAWING_RUN_XML}</w:p>`);

	const result = await replaceParagraphText(data, 0, 'New');

	const paragraph = (await readBlocks(result.data))[0];
	expect(findElements(paragraph, WORD_NS, 'drawing')).toHaveLength(1);
	expect(findElements(paragraph, WORD_NS, 't').map((text) => text.textContent)).toEqual(['New', 'inside image']);
  });

  it('should keep the break that clears a floating image when the text beside it is replaced', async () => {
	const data = await createTestDocx(
	  `<w:p>${DRAWING_RUN_XML}<w:r><w:t>Old</w:t></w:r>${CLEARING_BREAK_RUN_XML}</w:p>`,
	);

	const result = await replaceParagraphText(data, 0, 'New');

	const runs = findElements((await readBlocks(result.data))[0], WORD_NS, 'r');
	expect(runs).toHaveLength(3);
	expect(findElements(runs[0], WORD_NS, 'drawing')).toHaveLength(1);
	expect(runs[1].textContent).toBe('New');
	expect(findElements(runs[2], WORD_NS, 'br')[0].getAttributeNS(WORD_NS, 'clear')).toBe('all');
  });

  it('should use the paragraph mark formatting when the paragraph has no text', async () => {
	const data = await createTestDocx('<w:p><w:pPr><w:rPr><w:ins w:id="1"/><w:sz w:val="32"/></w:rPr></w:pPr></w:p>');

	const result = await replaceParagraphText(data, 0, 'Filled');

	const run = findElements((await readBlocks(result.data))[0], WORD_NS, 'r')[0];
	expect(getChildElements(getChildElements(run)[0]).map((child) => child.localName)).toEqual(['sz']);
  });

  it('should throw when the block is a table', async () => {
	const data = await createTestDocx(TABLE_XML);

	await expect(replaceParagraphText(data, 0, 'x')).rejects.toThrow('Only paragraphs');
  });
});

describe('deleteBlock', () => {
  it('should remove the block and focus the next one when the block is in the middle', async () => {
	const data = await createTestDocx(paragraphXml('A') + paragraphXml('B') + paragraphXml('C') + TEST_SECTION_PROPERTIES);

	const result = await deleteBlock(data, 1);

	expect((await readBlocks(result.data)).map((block) => block.textContent)).toEqual(['A', 'C']);
	expect(result.focusIndex).toBe(1);
  });

  it('should focus the previous block when the last block is deleted', async () => {
	const data = await createTestDocx(paragraphXml('A') + paragraphXml('B'));

	const result = await deleteBlock(data, 1);

	expect(result.focusIndex).toBe(0);
  });

  it('should leave an empty paragraph before the section properties when the only block is deleted', async () => {
	const data = await createTestDocx(paragraphXml('Only') + TEST_SECTION_PROPERTIES);

	const result = await deleteBlock(data, 0);

	const { document } = await loadDocxPackage(result.data);
	expect(getChildElements(getBody(document)).map((child) => child.localName)).toEqual(['p', 'sectPr']);
	expect(result.focusIndex).toBe(0);
  });

  it('should add an empty paragraph after a table when the document would end with the table', async () => {
	const data = await createTestDocx(TABLE_XML + paragraphXml('After') + TEST_SECTION_PROPERTIES);

	const result = await deleteBlock(data, 1);

	const { document } = await loadDocxPackage(result.data);
	expect(getChildElements(getBody(document)).map((child) => child.localName)).toEqual(['tbl', 'p', 'sectPr']);
  });

  it('should throw when the paragraph holds a section break', async () => {
	const data = await createTestDocx(`<w:p><w:pPr>${TEST_SECTION_PROPERTIES}</w:pPr></w:p>` + paragraphXml('Next'));

	await expect(deleteBlock(data, 0)).rejects.toThrow('cannot be deleted');
  });
});
