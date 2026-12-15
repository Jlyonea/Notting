import { getBodyBlocks } from './bodyBlocks';
import { getBody, loadDocxPackage } from './docxPackage';
import { insertContent } from './insertContent';
import { WORD_DRAWING_NS, WORD_NS } from './namespaces';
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

  it('should insert the text before the image when the text placement is above', async () => {
	const data = await createTestDocx(paragraphXml('First') + TEST_SECTION_PROPERTIES);

	const result = await insertContent(data, {
	  blockIndex: 0,
	  position: 'after',
	  text: 'Caption',
	  textPlacement: 'above',
	  image: TEST_IMAGE,
	});

	const { document } = await loadDocxPackage(result.data);
	const blocks = getBodyBlocks(document);
	expect(blocks).toHaveLength(3);
	expect(blocks[1].textContent).toBe('Caption');
	expect(findElements(blocks[2], WORD_DRAWING_NS, 'inline')).toHaveLength(1);
  });

  it('should link the image and its text with keep with next when they are separate paragraphs', async () => {
	const data = await createTestDocx(paragraphXml('First') + TEST_SECTION_PROPERTIES);

	const below = await insertContent(data, { blockIndex: 0, position: 'after', text: 'Caption', image: TEST_IMAGE });
	const above = await insertContent(data, {
	  blockIndex: 0,
	  position: 'after',
	  text: 'Caption',
	  textPlacement: 'above',
	  image: TEST_IMAGE,
	});

	const countKeepNext = async (result: { data: Uint8Array }) =>
	  getBodyBlocks((await loadDocxPackage(result.data)).document).map(
		(block) => findElements(block, WORD_NS, 'keepNext').length,
	  );
	expect(await countKeepNext(below)).toEqual([0, 1, 0]);
	expect(await countKeepNext(above)).toEqual([0, 1, 0]);
  });

  it('should align the image and the text when alignments are given', async () => {
	const data = await createTestDocx(paragraphXml('First') + TEST_SECTION_PROPERTIES);

	const result = await insertContent(data, {
	  blockIndex: 0,
	  position: 'after',
	  text: 'Caption',
	  textAlignment: 'right',
	  image: { ...TEST_IMAGE, alignment: 'left' },
	});

	const { document } = await loadDocxPackage(result.data);
	const blocks = getBodyBlocks(document);
	expect(findElements(blocks[1], WORD_NS, 'jc')[0].getAttributeNS(WORD_NS, 'val')).toBe('left');
	expect(findElements(blocks[2], WORD_NS, 'jc')[0].getAttributeNS(WORD_NS, 'val')).toBe('right');
  });

  it('should put a floating image and the text in one paragraph when the text placement is beside', async () => {
	const data = await createTestDocx(paragraphXml('First') + paragraphXml('Next') + TEST_SECTION_PROPERTIES);

	const result = await insertContent(data, {
	  blockIndex: 0,
	  position: 'after',
	  text: 'Caption',
	  textPlacement: 'beside',
	  image: { ...TEST_IMAGE, alignment: 'right' },
	});

	const { document } = await loadDocxPackage(result.data);
	const blocks = getBodyBlocks(document);
	expect(blocks).toHaveLength(3);
	expect(blocks[2].textContent).toBe('Next');
	expect(findElements(blocks[1], WORD_NS, 't').map((text) => text.textContent)).toEqual(['Caption']);
	expect(findElements(blocks[1], WORD_DRAWING_NS, 'inline')).toHaveLength(0);
	expect(findElements(blocks[1], WORD_DRAWING_NS, 'anchor')).toHaveLength(1);
	expect(findElements(blocks[1], WORD_DRAWING_NS, 'align')[0].textContent).toBe('right');
	const runs = getChildElements(blocks[1]).filter((child) => child.localName === 'r');
	expect(findElements(runs[0], WORD_DRAWING_NS, 'anchor')).toHaveLength(1);
	expect(findElements(runs[1], WORD_NS, 't')[0].textContent).toBe('Caption');
	const lastBreak = findElements(runs[2], WORD_NS, 'br')[0];
	expect(lastBreak.getAttributeNS(WORD_NS, 'clear')).toBe('all');
  });

  it('should float a centered image on the left when the text placement is beside', async () => {
	const data = await createTestDocx(paragraphXml('First') + TEST_SECTION_PROPERTIES);

	const result = await insertContent(data, {
	  blockIndex: 0,
	  position: 'after',
	  text: 'Caption',
	  textPlacement: 'beside',
	  image: { ...TEST_IMAGE, alignment: 'center' },
	});

	const { document } = await loadDocxPackage(result.data);
	expect(findElements(getBodyBlocks(document)[1], WORD_DRAWING_NS, 'align')[0].textContent).toBe('left');
  });

  it('should insert an inline image when the text placement is beside but there is no text', async () => {
	const data = await createTestDocx(paragraphXml('First') + TEST_SECTION_PROPERTIES);

	const result = await insertContent(data, { blockIndex: 0, position: 'after', textPlacement: 'beside', image: TEST_IMAGE });

	const { document } = await loadDocxPackage(result.data);
	const blocks = getBodyBlocks(document);
	expect(blocks).toHaveLength(2);
	expect(findElements(blocks[1], WORD_DRAWING_NS, 'inline')).toHaveLength(1);
  });

  it('should replace the blank line with the text when replaceBlank is set on an empty paragraph', async () => {
    const data = await createTestDocx(paragraphXml('First') + '<w:p/>' + paragraphXml('Second') + TEST_SECTION_PROPERTIES);

    const result = await insertContent(data, { blockIndex: 1, position: 'after', text: 'Note', replaceBlank: true });

    expect(await readBlockTexts(result.data)).toEqual(['First', 'Note', 'Second']);
    expect(result.firstInsertedIndex).toBe(1);
  });

  it('should replace the blank line with the image and the text when both are provided', async () => {
    const data = await createTestDocx('<w:p/>' + paragraphXml('Second') + TEST_SECTION_PROPERTIES);

    const result = await insertContent(data, {
      blockIndex: 0,
      position: 'after',
      text: 'Caption',
      image: TEST_IMAGE,
      replaceBlank: true,
    });

    const { document } = await loadDocxPackage(result.data);
    const blocks = getBodyBlocks(document);
    expect(blocks).toHaveLength(3);
    expect(findElements(blocks[0], WORD_DRAWING_NS, 'inline')).toHaveLength(1);
    expect(blocks.map((block) => block.textContent ?? '').slice(1)).toEqual(['Caption', 'Second']);
    expect(result.firstInsertedIndex).toBe(0);
  });

  it('should keep the selected paragraph when replaceBlank is set but the paragraph has text', async () => {
    const data = await createTestDocx(paragraphXml('First') + paragraphXml('Second'));

    const result = await insertContent(data, { blockIndex: 0, position: 'after', text: 'Note', replaceBlank: true });

    expect(await readBlockTexts(result.data)).toEqual(['First', 'Note', 'Second']);
    expect(result.firstInsertedIndex).toBe(1);
  });

  it('should keep a page break line when replaceBlank is set on it', async () => {
    const data = await createTestDocx('<w:p><w:r><w:br w:type="page"/></w:r></w:p>' + paragraphXml('Second'));

    const result = await insertContent(data, { blockIndex: 0, position: 'after', text: 'Note', replaceBlank: true });

    const { document } = await loadDocxPackage(result.data);
    const blocks = getBodyBlocks(document);
    expect(blocks).toHaveLength(3);
    expect(findElements(blocks[0], WORD_NS, 'br')).toHaveLength(1);
    expect(result.firstInsertedIndex).toBe(1);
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
