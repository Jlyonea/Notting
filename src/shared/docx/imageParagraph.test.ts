import { loadDocxPackage, readXmlPart } from './docxPackage';
import {
  addImagePart,
  calculateImageExtent,
  createFloatingImageRun,
  createImageParagraph,
  getMaxImageWidthEmu,
  getNextDrawingId,
  resolveImageExtension,
} from './imageParagraph';
import {
  CONTENT_TYPES_NS,
  PACKAGE_RELATIONSHIPS_NS,
  PICTURE_NS,
  RELATIONSHIPS_NS,
  WORD_DRAWING_NS,
  WORD_NS,
} from './namespaces';
import { createTestDocx, paragraphXml, TEST_PNG_BYTES, TEST_SECTION_PROPERTIES } from './testing/createTestDocx';
import { findElements, findFirstElement, getChildElements, parseXml, serializeXml } from './xml';

describe('imageParagraph', () => {
  describe('resolveImageExtension', () => {
	it('should return jpeg when the mime type is image/jpeg', () => {
	  expect(resolveImageExtension('image/jpeg', null)).toBe('jpeg');
	});

	it('should use the file extension when the mime type is missing', () => {
	  expect(resolveImageExtension(undefined, 'file:///cache/photo.JPG')).toBe('jpeg');
	});

	it('should throw when the image format is not supported by Word', () => {
	  expect(() => resolveImageExtension('image/heic', 'photo.heic')).toThrow('Unsupported image format');
	});
  });

  describe('calculateImageExtent', () => {
	it('should scale the image down proportionally when it is wider than the page', () => {
	  const extent = calculateImageExtent(2000, 1000, 9525 * 500);

	  expect(extent).toEqual({ cx: 9525 * 500, cy: 9525 * 250 });
	});

	it('should keep the original size when the image fits the page', () => {
	  expect(calculateImageExtent(100, 50, 9525 * 500)).toEqual({ cx: 9525 * 100, cy: 9525 * 50 });
	});

	it('should use the given fraction of the page width when a width ratio is given', () => {
	  expect(calculateImageExtent(100, 50, 9525 * 500, 0.4)).toEqual({ cx: 9525 * 200, cy: 9525 * 100 });
	});

	it('should throw when the width ratio is out of range', () => {
	  expect(() => calculateImageExtent(100, 50, 1000, 1.5)).toThrow('width ratio');
	});

	it('should throw when the image has no dimensions', () => {
	  expect(() => calculateImageExtent(0, 10, 1000)).toThrow('greater than zero');
	});
  });

  describe('getMaxImageWidthEmu', () => {
	it('should return the page width minus the margins when the body has section properties', async () => {
	  const { document } = await loadDocxPackage(await createTestDocx(paragraphXml('A') + TEST_SECTION_PROPERTIES));

	  expect(getMaxImageWidthEmu(document)).toBe((12240 - 1440 - 1440) * 635);
	});

	it('should return the default width when the body has no section properties', async () => {
	  const { document } = await loadDocxPackage(await createTestDocx(paragraphXml('A')));

	  expect(getMaxImageWidthEmu(document)).toBe(5486400);
	});
  });

  describe('addImagePart', () => {
	it('should add the media file, the relationship and the content type when the image is new', async () => {
	  const docxPackage = await loadDocxPackage(await createTestDocx(paragraphXml('A')));

	  const relationshipId = await addImagePart(docxPackage, {
		data: TEST_PNG_BYTES,
		extension: 'png',
		widthPx: 10,
		heightPx: 10,
	  });

	  expect(relationshipId).toBe('rId2');
	  expect(docxPackage.zip.file('word/media/notting-image-1.png')).not.toBeNull();

	  const relationships = await readXmlPart(docxPackage.zip, 'word/_rels/document.xml.rels');
	  const imageRelationship = findElements(relationships!, PACKAGE_RELATIONSHIPS_NS, 'Relationship').find(
		(element) => element.getAttribute('Id') === 'rId2',
	  );
	  expect(imageRelationship?.getAttribute('Target')).toBe('media/notting-image-1.png');

	  const contentTypes = await readXmlPart(docxPackage.zip, '[Content_Types].xml');
	  const pngDefault = findElements(contentTypes!, CONTENT_TYPES_NS, 'Default').find(
		(element) => element.getAttribute('Extension') === 'png',
	  );
	  expect(pngDefault?.getAttribute('ContentType')).toBe('image/png');
	});

	it('should use a new media file name when an image was already added', async () => {
	  const docxPackage = await loadDocxPackage(await createTestDocx(paragraphXml('A')));
	  const image = { data: TEST_PNG_BYTES, extension: 'png' as const, widthPx: 10, heightPx: 10 };

	  await addImagePart(docxPackage, image);
	  await addImagePart(docxPackage, image);

	  expect(docxPackage.zip.file('word/media/notting-image-2.png')).not.toBeNull();
	});
  });

  describe('getNextDrawingId', () => {
	it('should return the highest drawing id plus one when the document and its headers have drawings', async () => {
	  const drawing = '<w:p><w:r><w:drawing><wp:inline><wp:docPr id="5" name="A"/></wp:inline></w:drawing></w:r></w:p>';
	  const header = `<w:hdr xmlns:w="${WORD_NS}" xmlns:wp="${WORD_DRAWING_NS}"><wp:docPr id="9" name="B"/></w:hdr>`;
	  const docxPackage = await loadDocxPackage(
		await createTestDocx(drawing, { extraFiles: { 'word/header1.xml': header } }),
	  );

	  expect(await getNextDrawingId(docxPackage)).toBe(10);
	});
  });

  describe('createImageParagraph', () => {
	it('should keep the namespaces of the picture when the paragraph is serialized and parsed again', () => {
	  const document = parseXml(`<w:document xmlns:w="${WORD_NS}"><w:body/></w:document>`);
	  const body = findFirstElement(document, WORD_NS, 'body')!;
	  body.appendChild(
		createImageParagraph(document, { relationshipId: 'rId7', drawingId: 3, extent: { cx: 100, cy: 50 } }),
	  );

	  const reparsed = parseXml(serializeXml(document));

	  expect(findElements(reparsed, PICTURE_NS, 'pic')).toHaveLength(1);
	  const blip = findElements(reparsed, 'http://schemas.openxmlformats.org/drawingml/2006/main', 'blip')[0];
	  expect(blip.getAttributeNS(RELATIONSHIPS_NS, 'embed')).toBe('rId7');
	  expect(findElements(reparsed, WORD_DRAWING_NS, 'docPr')[0].getAttribute('id')).toBe('3');
	});

	it('should center the image when no alignment is given', () => {
	  const document = parseXml(`<w:document xmlns:w="${WORD_NS}"><w:body/></w:document>`);

	  const paragraph = createImageParagraph(document, { relationshipId: 'rId7', drawingId: 3, extent: { cx: 100, cy: 50 } });

	  expect(findElements(paragraph, WORD_NS, 'jc')[0].getAttributeNS(WORD_NS, 'val')).toBe('center');
	});

	it('should use the given alignment when the image is aligned to the right', () => {
	  const document = parseXml(`<w:document xmlns:w="${WORD_NS}"><w:body/></w:document>`);

	  const paragraph = createImageParagraph(document, {
		relationshipId: 'rId7',
		drawingId: 3,
		extent: { cx: 100, cy: 50 },
		alignment: 'right',
	  });

	  expect(findElements(paragraph, WORD_NS, 'jc')[0].getAttributeNS(WORD_NS, 'val')).toBe('right');
	});
  });

  describe('createFloatingImageRun', () => {
	it('should create an anchored drawing with square wrapping in schema order when the image floats', () => {
	  const document = parseXml(`<w:document xmlns:w="${WORD_NS}"><w:body/></w:document>`);

	  const run = createFloatingImageRun(document, {
		relationshipId: 'rId7',
		drawingId: 3,
		extent: { cx: 100, cy: 50 },
		side: 'left',
	  });

	  const anchor = findElements(run, WORD_DRAWING_NS, 'anchor')[0];
	  expect(getChildElements(anchor).map((child) => child.localName)).toEqual([
		'simplePos',
		'positionH',
		'positionV',
		'extent',
		'effectExtent',
		'wrapSquare',
		'docPr',
		'cNvGraphicFramePr',
		'graphic',
	  ]);
	  expect(findElements(anchor, WORD_DRAWING_NS, 'align')[0].textContent).toBe('left');
	  expect(anchor.getAttribute('behindDoc')).toBe('0');
	  expect(findElements(anchor, WORD_DRAWING_NS, 'docPr')[0].getAttribute('id')).toBe('3');
	});
  });
});
