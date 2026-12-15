import type { Document, Element } from '@xmldom/xmldom';
import type JSZip from 'jszip';

import type { DocxPackage } from './docxPackage';
import { getBody, getPartDirectory, getRelationshipsPath, readXmlPart, writeXmlPart } from './docxPackage';
import {
  CONTENT_TYPES_NS,
  DRAWING_NS,
  IMAGE_RELATIONSHIP_TYPE,
  PACKAGE_RELATIONSHIPS_NS,
  PICTURE_NS,
  WORD_DRAWING_NS,
  WORD_NS,
} from './namespaces';
import type { ParagraphAlignment } from './textParagraph';
import { createParagraphProperties } from './textParagraph';
import { createElement, findElements, findFirstElement, getChildElements, parseXml } from './xml';

export type ImageExtension = 'png' | 'jpeg' | 'gif' | 'bmp';

export interface InsertImage {
  data: Uint8Array;
  extension: ImageExtension;
  widthPx: number;
  heightPx: number;
  /** Fraction (0-1] of the page content width the image should take. When omitted, the original size is kept (shrunk to fit). */
  widthRatio?: number;
  /** Position of the image on the line. Centered when omitted. */
  alignment?: ParagraphAlignment;
}

export interface ImageExtent {
  cx: number;
  cy: number;
}

export interface ImageParagraphOptions {
  relationshipId: string;
  drawingId: number;
  extent: ImageExtent;
  alignment?: ParagraphAlignment;
}

/** Side of the text column where a floating image sits; the text flows on the other side. */
export type FloatingImageSide = 'left' | 'right';

export interface FloatingImageOptions {
  relationshipId: string;
  drawingId: number;
  extent: ImageExtent;
  side: FloatingImageSide;
}

/** What a new drawing needs once its image is stored in the package. */
export interface ImageDrawing {
  relationshipId: string;
  drawingId: number;
  extent: ImageExtent;
}

const EMUS_PER_PIXEL = 9525;
const EMUS_PER_TWIP = 635;
const DEFAULT_MAX_WIDTH_EMU = 5486400;
/** Space between a floating image and the text beside it (0.125 inch, the Word default). */
const FLOATING_TEXT_DISTANCE_EMU = '114300';
/** Base z-order Word uses for floating drawings; each drawing id gets its own value. */
const BASE_RELATIVE_HEIGHT = 251658240;
/** wp children an inline frame keeps from a floating one, in schema order (a:graphic comes after them). */
const INLINE_FRAME_CHILDREN = ['extent', 'effectExtent', 'docPr', 'cNvGraphicFramePr'];
const CONTENT_TYPES_PATH = '[Content_Types].xml';

const IMAGE_CONTENT_TYPES: Record<ImageExtension, string> = {
  png: 'image/png',
  jpeg: 'image/jpeg',
  gif: 'image/gif',
  bmp: 'image/bmp',
};

const MIME_TYPE_EXTENSIONS: Record<string, ImageExtension> = {
  'image/png': 'png',
  'image/jpeg': 'jpeg',
  'image/jpg': 'jpeg',
  'image/gif': 'gif',
  'image/bmp': 'bmp',
};

const FILE_EXTENSIONS: Record<string, ImageExtension> = {
  png: 'png',
  jpg: 'jpeg',
  jpeg: 'jpeg',
  gif: 'gif',
  bmp: 'bmp',
};

export function resolveImageExtension(mimeType?: string | null, fileNameOrUri?: string | null): ImageExtension {
  const fromMimeType = mimeType ? MIME_TYPE_EXTENSIONS[mimeType.toLowerCase()] : undefined;
  if (fromMimeType) {
	return fromMimeType;
  }

  const match = fileNameOrUri?.toLowerCase().match(/\.([a-z0-9]+)(?:\?.*)?$/);
  const fromFileName = match ? FILE_EXTENSIONS[match[1]] : undefined;
  if (fromFileName) {
	return fromFileName;
  }

  throw new Error(`Unsupported image format: ${mimeType ?? fileNameOrUri ?? 'unknown'}. Use PNG, JPEG, GIF or BMP.`);
}

/**
 * Converts the image size from pixels to EMUs, keeping the aspect ratio.
 * With a width ratio, the image takes that fraction of the page content width; otherwise it is only scaled down to fit.
 */
export function calculateImageExtent(
  widthPx: number,
  heightPx: number,
  maxWidthEmu: number,
  widthRatio?: number,
): ImageExtent {
  if (widthPx <= 0 || heightPx <= 0) {
	throw new Error('Image dimensions must be greater than zero.');
  }
  if (widthRatio !== undefined && !(widthRatio > 0 && widthRatio <= 1)) {
	throw new Error('Image width ratio must be greater than 0 and at most 1.');
  }

  const cx = widthPx * EMUS_PER_PIXEL;
  const cy = heightPx * EMUS_PER_PIXEL;
  const scale = widthRatio !== undefined ? (maxWidthEmu * widthRatio) / cx : Math.min(1, maxWidthEmu / cx);
  return { cx: Math.round(cx * scale), cy: Math.round(cy * scale) };
}

/**
 * Returns the page content width (page width minus left and right margins) of the last section, in EMUs.
 */
export function getMaxImageWidthEmu(document: Document): number {
  const sectionProperties = getChildElements(getBody(document))
	.filter((element) => element.namespaceURI === WORD_NS && element.localName === 'sectPr')
	.pop();
  if (!sectionProperties) {
	return DEFAULT_MAX_WIDTH_EMU;
  }

  const pageSize = findFirstElement(sectionProperties, WORD_NS, 'pgSz');
  const pageMargins = findFirstElement(sectionProperties, WORD_NS, 'pgMar');
  const pageWidth = Number(pageSize?.getAttributeNS(WORD_NS, 'w') || NaN);
  const leftMargin = Number(pageMargins?.getAttributeNS(WORD_NS, 'left') || 0);
  const rightMargin = Number(pageMargins?.getAttributeNS(WORD_NS, 'right') || 0);
  const contentWidthTwips = pageWidth - leftMargin - rightMargin;

  return Number.isFinite(contentWidthTwips) && contentWidthTwips > 0
	? contentWidthTwips * EMUS_PER_TWIP
	: DEFAULT_MAX_WIDTH_EMU;
}

/**
 * Adds the image file, its relationship and its content type to the package. Returns the relationship id.
 */
export async function addImagePart(docxPackage: DocxPackage, image: InsertImage): Promise<string> {
  const directory = getPartDirectory(docxPackage.documentPath);
  const fileName = createUniqueMediaFileName(docxPackage.zip, directory, image.extension);
  docxPackage.zip.file(`${directory}media/${fileName}`, image.data);

  const relationshipId = await addImageRelationship(docxPackage, `media/${fileName}`);
  await ensureImageContentType(docxPackage.zip, image.extension);
  return relationshipId;
}

/**
 * Returns a drawing id (wp:docPr/@id) that is not used by the document nor by the other XML parts.
 */
export async function getNextDrawingId(docxPackage: DocxPackage): Promise<number> {
  let maxId = 0;
  findElements(docxPackage.document, WORD_DRAWING_NS, 'docPr').forEach((element) => {
	maxId = Math.max(maxId, Number(element.getAttribute('id')) || 0);
  });

  const otherParts = docxPackage.zip.file(/\.xml$/i).filter((file) => file.name !== docxPackage.documentPath);
  for (const file of otherParts) {
	const content = await file.async('string');
	for (const match of content.matchAll(/<(?:\w+:)?docPr\b[^>]*?\sid="(\d+)"/g)) {
	  maxId = Math.max(maxId, Number(match[1]));
	}
  }

  return maxId + 1;
}

/**
 * Stores the image in the package and returns the relationship, a free drawing id and the size on the page.
 */
export async function addImageDrawing(docxPackage: DocxPackage, image: InsertImage): Promise<ImageDrawing> {
  const relationshipId = await addImagePart(docxPackage, image);
  const drawingId = await getNextDrawingId(docxPackage);
  const extent = calculateImageExtent(
	image.widthPx,
	image.heightPx,
	getMaxImageWidthEmu(docxPackage.document),
	image.widthRatio,
  );
  return { relationshipId, drawingId, extent };
}

export function createImageParagraph(document: Document, options: ImageParagraphOptions): Element {
  const { relationshipId, drawingId, extent, alignment = 'center' } = options;
  const inline = createElement(document, 'wp:inline', { distT: '0', distB: '0', distL: '0', distR: '0' }, [
	createElement(document, 'wp:extent', { cx: String(extent.cx), cy: String(extent.cy) }),
	createElement(document, 'wp:effectExtent', { l: '0', t: '0', r: '0', b: '0' }),
	...createPictureElements(document, relationshipId, drawingId, extent),
  ]);

  const paragraphProperties = createParagraphProperties(document, alignment);
  const run = createElement(document, 'w:r', {}, [createElement(document, 'w:drawing', {}, [inline])]);
  return createElement(document, 'w:p', {}, paragraphProperties ? [paragraphProperties, run] : [run]);
}

/**
 * Creates a run with an image that floats on one side of the column with square text wrapping,
 * so the text of the same paragraph flows beside it. The image top is aligned with the paragraph top.
 */
export function createFloatingImageRun(document: Document, options: FloatingImageOptions): Element {
  const { relationshipId, drawingId, extent, side } = options;
  const anchor = createFloatingFrame(document, drawingId, side, [
	createElement(document, 'wp:extent', { cx: String(extent.cx), cy: String(extent.cy) }),
	createElement(document, 'wp:effectExtent', { l: '0', t: '0', r: '0', b: '0' }),
  ], createPictureElements(document, relationshipId, drawingId, extent));
  return createElement(document, 'w:r', {}, [createElement(document, 'w:drawing', {}, [anchor])]);
}

/**
 * Replaces an inline drawing frame (wp:inline) by a floating one on the given side, keeping the picture, its size,
 * name and crop. Returns the new frame.
 */
export function convertToFloatingFrame(document: Document, inline: Element, side: FloatingImageSide): Element {
  const extent = findDrawingChild(inline, 'extent');
  if (!extent) {
	throw new Error('The image has no size (wp:extent).');
  }
  const effectExtent =
	findDrawingChild(inline, 'effectExtent') ?? createElement(document, 'wp:effectExtent', { l: '0', t: '0', r: '0', b: '0' });
  const pictureElements = getChildElements(inline).filter((child) => child !== extent && child !== effectExtent);
  const drawingId = Number(findDrawingChild(inline, 'docPr')?.getAttribute('id')) || 0;
  const anchor = createFloatingFrame(document, drawingId, side, [extent, effectExtent], pictureElements);
  inline.parentNode?.replaceChild(anchor, inline);
  return anchor;
}

/**
 * Replaces a floating drawing frame (wp:anchor) by an inline one, keeping the picture, its size, name and crop.
 * Returns the new frame.
 */
export function convertToInlineFrame(document: Document, anchor: Element): Element {
  const kept = getChildElements(anchor).filter(
	(child) =>
	  (child.namespaceURI === WORD_DRAWING_NS && INLINE_FRAME_CHILDREN.includes(child.localName ?? '')) ||
	  (child.namespaceURI === DRAWING_NS && child.localName === 'graphic'),
  );
  const inline = createElement(document, 'wp:inline', { distT: '0', distB: '0', distL: '0', distR: '0' }, kept);
  anchor.parentNode?.replaceChild(inline, anchor);
  return inline;
}

/**
 * Moves a floating drawing frame to one side of the text column.
 */
export function setFloatingSide(document: Document, anchor: Element, side: FloatingImageSide): void {
  const positionH = createElement(document, 'wp:positionH', { relativeFrom: 'column' }, [
	createTextElement(document, 'wp:align', side),
  ]);
  const current = findDrawingChild(anchor, 'positionH');
  if (current) {
	anchor.replaceChild(positionH, current);
  } else {
	anchor.insertBefore(positionH, findDrawingChild(anchor, 'positionV') ?? findDrawingChild(anchor, 'extent') ?? null);
  }
}

/** Reads the size of a drawing frame on the page, or null when it is missing. */
export function readDrawingExtent(frame: Element): ImageExtent | null {
  const extent = findDrawingChild(frame, 'extent');
  const cx = Number(extent?.getAttribute('cx'));
  const cy = Number(extent?.getAttribute('cy'));
  return cx > 0 && cy > 0 ? { cx, cy } : null;
}

/** Sets the size of a drawing frame on the page and of its picture. */
export function setDrawingExtent(frame: Element, extent: ImageExtent): void {
  // The picture size is a:xfrm/a:ext; other a:ext elements (a:extLst) are extensions, not sizes.
  const transform = findFirstElement(frame, DRAWING_NS, 'xfrm');
  const pictureSize = transform
	? getChildElements(transform).find((child) => child.namespaceURI === DRAWING_NS && child.localName === 'ext')
	: undefined;
  const sizes = [findDrawingChild(frame, 'extent'), pictureSize];
  sizes.forEach((size) => {
	size?.setAttribute('cx', String(extent.cx));
	size?.setAttribute('cy', String(extent.cy));
  });
}

function findDrawingChild(frame: Element, localName: string): Element | undefined {
  return getChildElements(frame).find((child) => child.namespaceURI === WORD_DRAWING_NS && child.localName === localName);
}

/**
 * Creates a floating frame with square text wrapping on one side of the column, aligned with the paragraph top.
 * sizeElements are wp:extent and wp:effectExtent; pictureElements are wp:docPr, the frame locks and the picture.
 */
function createFloatingFrame(
  document: Document,
  drawingId: number,
  side: FloatingImageSide,
  sizeElements: Element[],
  pictureElements: Element[],
): Element {
  return createElement(
	document,
	'wp:anchor',
	{
	  distT: '0',
	  distB: '0',
	  distL: FLOATING_TEXT_DISTANCE_EMU,
	  distR: FLOATING_TEXT_DISTANCE_EMU,
	  simplePos: '0',
	  relativeHeight: String(BASE_RELATIVE_HEIGHT + drawingId),
	  behindDoc: '0',
	  locked: '0',
	  layoutInCell: '1',
	  allowOverlap: '1',
	},
	[
	  createElement(document, 'wp:simplePos', { x: '0', y: '0' }),
	  createElement(document, 'wp:positionH', { relativeFrom: 'column' }, [createTextElement(document, 'wp:align', side)]),
	  createElement(document, 'wp:positionV', { relativeFrom: 'paragraph' }, [
		createTextElement(document, 'wp:posOffset', '0'),
	  ]),
	  ...sizeElements,
	  createElement(document, 'wp:wrapSquare', { wrapText: 'bothSides' }),
	  ...pictureElements,
	],
  );
}

function createTextElement(document: Document, qualifiedName: string, text: string): Element {
  const element = createElement(document, qualifiedName);
  element.appendChild(document.createTextNode(text));
  return element;
}

/** The elements shared by inline and floating drawings, after the wrapping settings (docPr, frame locks, picture). */
function createPictureElements(
  document: Document,
  relationshipId: string,
  drawingId: number,
  extent: ImageExtent,
): Element[] {
  const extentAttributes = { cx: String(extent.cx), cy: String(extent.cy) };
  const pictureName = `Picture ${drawingId}`;

  const picture = createElement(document, 'pic:pic', {}, [
	createElement(document, 'pic:nvPicPr', {}, [
	  createElement(document, 'pic:cNvPr', { id: '0', name: pictureName }),
	  createElement(document, 'pic:cNvPicPr'),
	]),
	createElement(document, 'pic:blipFill', {}, [
	  createElement(document, 'a:blip', { 'r:embed': relationshipId }),
	  createElement(document, 'a:stretch', {}, [createElement(document, 'a:fillRect')]),
	]),
	createElement(document, 'pic:spPr', {}, [
	  createElement(document, 'a:xfrm', {}, [
		createElement(document, 'a:off', { x: '0', y: '0' }),
		createElement(document, 'a:ext', extentAttributes),
	  ]),
	  createElement(document, 'a:prstGeom', { prst: 'rect' }, [createElement(document, 'a:avLst')]),
	]),
  ]);

  return [
	createElement(document, 'wp:docPr', { id: String(drawingId), name: pictureName }),
	createElement(document, 'wp:cNvGraphicFramePr', {}, [
	  createElement(document, 'a:graphicFrameLocks', { noChangeAspect: '1' }),
	]),
	createElement(document, 'a:graphic', {}, [createElement(document, 'a:graphicData', { uri: PICTURE_NS }, [picture])]),
  ];
}

function createUniqueMediaFileName(zip: JSZip, directory: string, extension: ImageExtension): string {
  let counter = 1;
  while (zip.file(`${directory}media/notting-image-${counter}.${extension}`)) {
	counter++;
  }
  return `notting-image-${counter}.${extension}`;
}

async function addImageRelationship(docxPackage: DocxPackage, target: string): Promise<string> {
  const path = getRelationshipsPath(docxPackage.documentPath);
  const relationships =
	(await readXmlPart(docxPackage.zip, path)) ?? parseXml(`<Relationships xmlns="${PACKAGE_RELATIONSHIPS_NS}"/>`);
  const root = relationships.documentElement;
  if (!root) {
	throw new Error(`The relationships part "${path}" is invalid.`);
  }

  const existingIds = new Set(
	findElements(relationships, PACKAGE_RELATIONSHIPS_NS, 'Relationship').map((element) => element.getAttribute('Id')),
  );
  let counter = existingIds.size + 1;
  while (existingIds.has(`rId${counter}`)) {
	counter++;
  }
  const relationshipId = `rId${counter}`;

  const relationship = relationships.createElementNS(PACKAGE_RELATIONSHIPS_NS, 'Relationship');
  relationship.setAttribute('Id', relationshipId);
  relationship.setAttribute('Type', IMAGE_RELATIONSHIP_TYPE);
  relationship.setAttribute('Target', target);
  root.appendChild(relationship);

  writeXmlPart(docxPackage.zip, path, relationships);
  return relationshipId;
}

async function ensureImageContentType(zip: JSZip, extension: ImageExtension): Promise<void> {
  const contentTypes = await readXmlPart(zip, CONTENT_TYPES_PATH);
  const root = contentTypes?.documentElement;
  if (!contentTypes || !root) {
	throw new Error('The Word document has no [Content_Types].xml part.');
  }

  const alreadyRegistered = findElements(contentTypes, CONTENT_TYPES_NS, 'Default').some(
	(element) => (element.getAttribute('Extension') ?? '').toLowerCase() === extension,
  );
  if (alreadyRegistered) {
	return;
  }

  const defaultElement = contentTypes.createElementNS(CONTENT_TYPES_NS, 'Default');
  defaultElement.setAttribute('Extension', extension);
  defaultElement.setAttribute('ContentType', IMAGE_CONTENT_TYPES[extension]);
  root.insertBefore(defaultElement, root.firstChild);
  writeXmlPart(zip, CONTENT_TYPES_PATH, contentTypes);
}
