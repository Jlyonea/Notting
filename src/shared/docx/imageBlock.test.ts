import type { Element } from '@xmldom/xmldom';

import { getBodyBlocks } from './bodyBlocks';
import { loadDocxPackage } from './docxPackage';
import { extractParagraphText, getBlockDetails } from './editBlock';
import { editImageBlock } from './imageBlock';
import { insertContent } from './insertContent';
import type { InsertContent } from './insertContent';
import { DRAWING_NS, PICTURE_NS, RELATIONSHIPS_NS, WORD_DRAWING_NS, WORD_NS } from './namespaces';
import { createTestDocx, paragraphXml, TEST_PNG_BYTES, TEST_SECTION_PROPERTIES } from './testing/createTestDocx';
import { findElements, findFirstElement } from './xml';

const TEST_IMAGE = { data: TEST_PNG_BYTES, extension: 'png' as const, widthPx: 20, heightPx: 10 };
/** Content width of TEST_SECTION_PROPERTIES (9360 twips) in EMUs. */
const CONTENT_WIDTH_EMU = 9360 * 635;
const PICTURE_RUN_XML =
  '<w:r><w:drawing><wp:inline><wp:extent cx="1905000" cy="952500"/><wp:docPr id="7" name="Photo"/>' +
  `<a:graphic xmlns:a="${DRAWING_NS}"><a:graphicData uri="${PICTURE_NS}"><pic:pic xmlns:pic="${PICTURE_NS}">` +
  '<pic:blipFill><a:blip r:embed="rId9"/></pic:blipFill>' +
  '<pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="1905000" cy="952500"/></a:xfrm></pic:spPr>' +
  '</pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r>';

/** Creates "First", then the image with the caption, then "Next". */
async function createImageDocx(content: Partial<InsertContent> = {}): Promise<Uint8Array> {
  const data = await createTestDocx(paragraphXml('First') + paragraphXml('Next') + TEST_SECTION_PROPERTIES);
  const result = await insertContent(data, {
	blockIndex: 0,
	position: 'after',
	text: 'Caption',
	image: { ...TEST_IMAGE, widthRatio: 0.5 },
	...content,
  });
  return result.data;
}

async function readBlocks(data: Uint8Array) {
  const { document } = await loadDocxPackage(data);
  return getBodyBlocks(document);
}

/** The visible text of each block (the position values of a floating image are not text). */
function readTexts(blocks: Element[]): string[] {
  return blocks.map(extractParagraphText);
}

function readKeepNext(paragraph: Element): boolean {
  return findElements(paragraph, WORD_NS, 'keepNext').length > 0;
}

describe('getBlockDetails for images', () => {
  it('should return the image and the text below it when Notting inserted them together', async () => {
	const data = await createImageDocx();

	const details = await getBlockDetails(data, 1);

	expect(details.text).toBe('Caption');
	expect(details.image).toMatchObject({ alignment: 'center', textPlacement: 'below', textBlockIndex: 2 });
	expect(details.image?.widthRatio).toBeCloseTo(0.5, 3);
	expect(details.image?.file?.extension).toBe('png');
	expect(Array.from(details.image?.file?.data ?? [])).toEqual(Array.from(TEST_PNG_BYTES));
  });

  it('should return the text above the image when the text placement was above', async () => {
	const data = await createImageDocx({ textPlacement: 'above' });

	const details = await getBlockDetails(data, 2);

	expect(details.text).toBe('Caption');
	expect(details.image).toMatchObject({ textPlacement: 'above', textBlockIndex: 1 });
  });

  it('should return the text beside a floating image', async () => {
	const data = await createImageDocx({ textPlacement: 'beside', image: { ...TEST_IMAGE, alignment: 'right' } });

	const details = await getBlockDetails(data, 1);

	expect(details.text).toBe('Caption');
	expect(details.image).toMatchObject({ alignment: 'right', textPlacement: 'beside', textBlockIndex: null });
  });

  it('should not attach the next paragraph when it is not linked to the image', async () => {
	const data = await createImageDocx({ text: '' });

	const details = await getBlockDetails(data, 1);

	expect(details.text).toBe('');
	expect(details.image).toMatchObject({ textBlockIndex: null });
  });

  it('should attach a caption paragraph below a picture created by Word', async () => {
	const data = await createTestDocx(
	  `<w:p>${PICTURE_RUN_XML}</w:p>` +
		'<w:p><w:pPr><w:pStyle w:val="Legenda"/></w:pPr><w:r><w:t>Figura 1</w:t></w:r></w:p>' +
		TEST_SECTION_PROPERTIES,
	);

	const details = await getBlockDetails(data, 0);

	expect(details.text).toBe('Figura 1');
	expect(details.image).toMatchObject({ alignment: 'left', textBlockIndex: 1, file: null });
  });

  it('should return no image when the picture is in the middle of a text', async () => {
	const data = await createTestDocx(`<w:p><w:r><w:t>Before</w:t></w:r>${PICTURE_RUN_XML}</w:p>`);

	const details = await getBlockDetails(data, 0);

	expect(details.image).toBeNull();
	expect(details.text).toBe('Before');
  });
});

describe('editImageBlock', () => {
  it('should change the text below the image and its alignment in place', async () => {
	const data = await createImageDocx();

	const result = await editImageBlock(data, 1, { text: 'New', textPlacement: 'below', alignment: 'right' });

	const blocks = await readBlocks(result.data);
	expect(readTexts(blocks)).toEqual(['First', '', 'New', 'Next']);
	expect(findElements(blocks[1], WORD_NS, 'jc')[0].getAttributeNS(WORD_NS, 'val')).toBe('right');
	expect(readKeepNext(blocks[1])).toBe(true);
	expect(result.focusIndex).toBe(1);
  });

  it('should move the text beside the image and make the image float', async () => {
	const data = await createImageDocx();

	const result = await editImageBlock(data, 1, { text: 'Caption', textPlacement: 'beside' });

	const blocks = await readBlocks(result.data);
	expect(readTexts(blocks)).toEqual(['First', 'Caption', 'Next']);
	expect(findElements(blocks[1], WORD_DRAWING_NS, 'anchor')).toHaveLength(1);
	expect(findElements(blocks[1], WORD_DRAWING_NS, 'align')[0].textContent).toBe('left');
	expect(findElements(blocks[1], WORD_NS, 'br')[0].getAttributeNS(WORD_NS, 'clear')).toBe('all');
	expect(readKeepNext(blocks[1])).toBe(false);
  });

  it('should move the text above an inline image when the floating image text goes above', async () => {
	const data = await createImageDocx({ textPlacement: 'beside', image: { ...TEST_IMAGE, alignment: 'right' } });

	const result = await editImageBlock(data, 1, { text: 'Caption', textPlacement: 'above' });

	const blocks = await readBlocks(result.data);
	expect(readTexts(blocks)).toEqual(['First', 'Caption', '', 'Next']);
	expect(readKeepNext(blocks[1])).toBe(true);
	expect(findElements(blocks[2], WORD_DRAWING_NS, 'inline')).toHaveLength(1);
	expect(findElements(blocks[2], WORD_NS, 'br')).toHaveLength(0);
	expect(findElements(blocks[2], WORD_NS, 'jc')[0].getAttributeNS(WORD_NS, 'val')).toBe('right');
	expect(result.focusIndex).toBe(1);
  });

  it('should resize the image keeping its aspect ratio', async () => {
	const data = await createImageDocx();

	const result = await editImageBlock(data, 1, { text: 'Caption', textPlacement: 'below', widthRatio: 0.25 });

	const image = (await readBlocks(result.data))[1];
	const cx = Math.round(CONTENT_WIDTH_EMU * 0.25);
	const extent = findFirstElement(image, WORD_DRAWING_NS, 'extent');
	const pictureSize = findFirstElement(image, DRAWING_NS, 'ext');
	expect(extent?.getAttribute('cx')).toBe(String(cx));
	expect(extent?.getAttribute('cy')).toBe(String(Math.round(cx / 2)));
	expect(pictureSize?.getAttribute('cx')).toBe(String(cx));
  });

  it('should replace the picture and keep its width', async () => {
	const data = await createImageDocx();
	const replacement = { data: new Uint8Array([1, 2, 3]), extension: 'png' as const, widthPx: 10, heightPx: 10 };

	const result = await editImageBlock(data, 1, { text: 'Caption', textPlacement: 'below', replacement });

	const details = await getBlockDetails(result.data, 1);
	expect(Array.from(details.image?.file?.data ?? [])).toEqual([1, 2, 3]);
	expect(details.image?.widthRatio).toBeCloseTo(0.5, 3);
	const image = (await readBlocks(result.data))[1];
	const extent = findFirstElement(image, WORD_DRAWING_NS, 'extent');
	expect(extent?.getAttribute('cx')).toBe(extent?.getAttribute('cy'));
	expect(findFirstElement(image, DRAWING_NS, 'blip')?.getAttributeNS(RELATIONSHIPS_NS, 'embed')).toBeTruthy();
  });

  it('should keep the text and remove the image paragraph when the image is removed', async () => {
	const data = await createImageDocx();

	const result = await editImageBlock(data, 1, { text: 'Caption', textPlacement: 'below', removeImage: true });

	const blocks = await readBlocks(result.data);
	expect(readTexts(blocks)).toEqual(['First', 'Caption', 'Next']);
	expect(findElements(blocks[1], WORD_NS, 'drawing')).toHaveLength(0);
	expect(result.focusIndex).toBe(1);
  });

  it('should remove the attached text paragraph and the link when the text is cleared', async () => {
	const data = await createImageDocx();

	const result = await editImageBlock(data, 1, { text: '', textPlacement: 'below' });

	const blocks = await readBlocks(result.data);
	expect(readTexts(blocks)).toEqual(['First', '', 'Next']);
	expect(readKeepNext(blocks[1])).toBe(false);
  });

  it('should throw when the block is not an image', async () => {
	const data = await createTestDocx(paragraphXml('Text'));

	await expect(editImageBlock(data, 0, { text: 'x', textPlacement: 'below' })).rejects.toThrow('not an image');
  });
});
