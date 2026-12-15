import { getBodyBlocks } from './bodyBlocks';
import { getBody, loadDocxPackage } from './docxPackage';
import { deleteBlock, editParagraph, getBlockDetails } from './editBlock';
import { MARKUP_COMPATIBILITY_NS, WORD_DRAWING_NS, WORD_NS } from './namespaces';
import { createTestDocx, paragraphXml, TEST_PNG_BYTES, TEST_SECTION_PROPERTIES } from './testing/createTestDocx';
import { findElements, getChildElements } from './xml';

const TABLE_XML = '<w:tbl><w:tr><w:tc><w:p><w:r><w:t>Cell</w:t></w:r></w:p></w:tc></w:tr></w:tbl>';
const DRAWING_RUN_XML = '<w:r><w:drawing><wp:inline><w:t>inside image</w:t></wp:inline></w:drawing></w:r>';
const CLEARING_BREAK_RUN_XML = '<w:r><w:br w:type="textWrapping" w:clear="all"/></w:r>';
const TEST_IMAGE = { data: TEST_PNG_BYTES, extension: 'png' as const, widthPx: 20, heightPx: 10 };
const NO_STYLE = { bold: false, color: null, highlight: null };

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

	expect(details).toEqual({
	  kind: 'paragraph',
	  text: 'A\tB\nC',
	  style: NO_STYLE,
	  alignment: null,
	  image: null,
	  editRestriction: null,
	  deleteRestriction: null,
	});
  });

  it('should return the bold, color, highlight and alignment set on the paragraph', async () => {
	const data = await createTestDocx(
	  '<w:p><w:pPr><w:jc w:val="end"/></w:pPr>' +
		'<w:r><w:rPr><w:b/><w:color w:val="c62828"/><w:highlight w:val="yellow"/></w:rPr><w:t>Styled</w:t></w:r></w:p>' +
		'<w:p><w:pPr><w:jc w:val="both"/></w:pPr><w:r><w:rPr><w:b w:val="0"/><w:color w:val="auto"/>' +
		'<w:highlight w:val="darkRed"/></w:rPr><w:t>Plain</w:t></w:r></w:p>',
	);

	const styled = await getBlockDetails(data, 0);
	const plain = await getBlockDetails(data, 1);

	expect(styled.style).toEqual({ bold: true, color: 'C62828', highlight: 'yellow' });
	expect(styled.alignment).toBe('right');
	expect(plain.style).toEqual(NO_STYLE);
	expect(plain.alignment).toBeNull();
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

describe('editParagraph', () => {
  it('should replace the text keeping the paragraph properties and the first run formatting', async () => {
	const data = await createTestDocx(
	  '<w:p><w:pPr><w:pStyle w:val="Heading1"/></w:pPr><w:bookmarkStart w:id="0" w:name="mark"/>' +
		'<w:r><w:rPr><w:b/><w:color w:val="FF0000"/></w:rPr><w:t>Old</w:t></w:r>' +
		'<w:r><w:rPr><w:i/></w:rPr><w:t> text</w:t></w:r><w:bookmarkEnd w:id="0"/></w:p>',
	);

	const result = await editParagraph(data, 0, { text: 'New\ttext' });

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

	const result = await editParagraph(data, 0, { text: 'New' });

	const paragraph = (await readBlocks(result.data))[0];
	expect(findElements(paragraph, WORD_NS, 'drawing')).toHaveLength(1);
	expect(findElements(paragraph, WORD_NS, 't').map((text) => text.textContent)).toEqual(['New', 'inside image']);
  });

  it('should keep the break that clears a floating image when the text beside it is replaced', async () => {
	const data = await createTestDocx(
	  `<w:p>${DRAWING_RUN_XML}<w:r><w:t>Old</w:t></w:r>${CLEARING_BREAK_RUN_XML}</w:p>`,
	);

	const result = await editParagraph(data, 0, { text: 'New' });

	const runs = findElements((await readBlocks(result.data))[0], WORD_NS, 'r');
	expect(runs).toHaveLength(3);
	expect(findElements(runs[0], WORD_NS, 'drawing')).toHaveLength(1);
	expect(runs[1].textContent).toBe('New');
	expect(findElements(runs[2], WORD_NS, 'br')[0].getAttributeNS(WORD_NS, 'clear')).toBe('all');
  });

  it('should use the paragraph mark formatting when the paragraph has no text', async () => {
	const data = await createTestDocx('<w:p><w:pPr><w:rPr><w:ins w:id="1"/><w:sz w:val="32"/></w:rPr></w:pPr></w:p>');

	const result = await editParagraph(data, 0, { text: 'Filled' });

	const run = findElements((await readBlocks(result.data))[0], WORD_NS, 'r')[0];
	expect(getChildElements(getChildElements(run)[0]).map((child) => child.localName)).toEqual(['sz']);
  });

  it('should apply the new bold, color and highlight keeping the other run formatting in schema order', async () => {
	const data = await createTestDocx(
	  '<w:p><w:r><w:rPr><w:rFonts w:ascii="Arial"/><w:b/><w:sz w:val="28"/></w:rPr><w:t>Old</w:t></w:r></w:p>',
	);

	const result = await editParagraph(data, 0, {
	  text: 'Old',
	  textStyle: { bold: false, color: '1565C0', highlight: 'green' },
	});

	const run = findElements((await readBlocks(result.data))[0], WORD_NS, 'r')[0];
	const properties = getChildElements(getChildElements(run)[0]);
	expect(properties.map((child) => child.localName)).toEqual(['rFonts', 'color', 'sz', 'highlight']);
	expect(properties[1].getAttributeNS(WORD_NS, 'val')).toBe('1565C0');
	expect(run.textContent).toBe('Old');
  });

  it('should set the alignment in schema order and keep the runs when only the alignment changes', async () => {
	const data = await createTestDocx(
	  '<w:p><w:pPr><w:pStyle w:val="Normal"/><w:jc w:val="left"/><w:rPr><w:b/></w:rPr></w:pPr>' +
		'<w:r><w:t>A</w:t></w:r><w:r><w:rPr><w:i/></w:rPr><w:t>B</w:t></w:r></w:p>',
	);

	const result = await editParagraph(data, 0, { text: 'AB', textAlignment: 'center' });

	const paragraph = (await readBlocks(result.data))[0];
	const properties = getChildElements(getChildElements(paragraph)[0]);
	expect(properties.map((child) => child.localName)).toEqual(['pStyle', 'jc', 'rPr']);
	expect(properties[1].getAttributeNS(WORD_NS, 'val')).toBe('center');
	expect(findElements(paragraph, WORD_NS, 'r')).toHaveLength(2);
  });

  it('should add the paragraph properties when an unformatted paragraph gets an alignment', async () => {
	const data = await createTestDocx(paragraphXml('Text'));

	const result = await editParagraph(data, 0, { text: 'Text', textAlignment: 'right' });

	const paragraph = (await readBlocks(result.data))[0];
	expect(getChildElements(paragraph)[0].localName).toBe('pPr');
	expect(findElements(paragraph, WORD_NS, 'jc')[0].getAttributeNS(WORD_NS, 'val')).toBe('right');
  });

  it('should put the new image above the paragraph when the text goes below it', async () => {
	const data = await createTestDocx(paragraphXml('Text') + TEST_SECTION_PROPERTIES);

	const result = await editParagraph(data, 0, { text: 'Text', image: TEST_IMAGE, textPlacement: 'below' });

	const blocks = await readBlocks(result.data);
	expect(blocks).toHaveLength(2);
	expect(findElements(blocks[0], WORD_DRAWING_NS, 'inline')).toHaveLength(1);
	expect(blocks[1].textContent).toBe('Text');
	expect(result.focusIndex).toBe(0);
  });

  it('should put the new image below the paragraph when the text goes above it', async () => {
	const data = await createTestDocx(paragraphXml('Text') + TEST_SECTION_PROPERTIES);

	const result = await editParagraph(data, 0, { text: 'Text', image: TEST_IMAGE, textPlacement: 'above' });

	const blocks = await readBlocks(result.data);
	expect(blocks[0].textContent).toBe('Text');
	expect(findElements(blocks[1], WORD_DRAWING_NS, 'inline')).toHaveLength(1);
  });

  it('should float the new image at the start of the paragraph when the text goes beside it', async () => {
	const data = await createTestDocx(
	  '<w:p><w:pPr><w:jc w:val="center"/></w:pPr><w:r><w:t>Text</w:t></w:r></w:p>' + TEST_SECTION_PROPERTIES,
	);

	const result = await editParagraph(data, 0, {
	  text: 'Text',
	  image: { ...TEST_IMAGE, alignment: 'right' },
	  textPlacement: 'beside',
	});

	const blocks = await readBlocks(result.data);
	expect(blocks).toHaveLength(1);
	const children = getChildElements(blocks[0]);
	expect(children.map((child) => child.localName)).toEqual(['pPr', 'r', 'r', 'r']);
	expect(findElements(children[1], WORD_DRAWING_NS, 'anchor')).toHaveLength(1);
	expect(findElements(children[1], WORD_DRAWING_NS, 'align')[0].textContent).toBe('right');
	expect(findElements(children[2], WORD_NS, 't')[0].textContent).toBe('Text');
	expect(findElements(children[3], WORD_NS, 'br')[0].getAttributeNS(WORD_NS, 'clear')).toBe('all');
  });

  it('should not add a second clearing break when the paragraph already has one', async () => {
	const data = await createTestDocx(`<w:p><w:r><w:t>Text</w:t></w:r>${CLEARING_BREAK_RUN_XML}</w:p>`);

	const result = await editParagraph(data, 0, { text: 'Text', image: TEST_IMAGE, textPlacement: 'beside' });

	const paragraph = (await readBlocks(result.data))[0];
	expect(findElements(paragraph, WORD_NS, 'br')).toHaveLength(1);
  });

  it('should throw when the block is a table', async () => {
	const data = await createTestDocx(TABLE_XML);

	await expect(editParagraph(data, 0, { text: 'x' })).rejects.toThrow('Only paragraphs');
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
