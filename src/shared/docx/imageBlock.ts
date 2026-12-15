import type { Document, Element } from '@xmldom/xmldom';

import { getBodyBlocks } from './bodyBlocks';
import type { DocxPackage } from './docxPackage';
import { getPartDirectory, getRelationshipsPath, loadDocxPackage, readXmlPart, saveDocxPackage } from './docxPackage';
import type { EditBlockResult } from './editBlock';
import type { ImageExtension, ImageExtent, InsertImage } from './imageParagraph';
import {
  addImagePart,
  calculateImageExtent,
  convertToFloatingFrame,
  convertToInlineFrame,
  getMaxImageWidthEmu,
  readDrawingExtent,
  resolveImageExtension,
  setDrawingExtent,
  setFloatingSide,
} from './imageParagraph';
import type { TextPlacement } from './insertContent';
import {
  DRAWING_NS,
  MARKUP_COMPATIBILITY_NS,
  PACKAGE_RELATIONSHIPS_NS,
  PICTURE_NS,
  RELATIONSHIPS_NS,
  WORD_DRAWING_NS,
  WORD_NS,
} from './namespaces';
import {
  containsMedia,
  createTextRunProperties,
  ensureEndingParagraph,
  extractParagraphText,
  findTemplateRunProperties,
  findWordChild,
  hasSectionBreak,
  isClearingBreakRun,
  removeParagraphText,
  replaceText,
} from './paragraphContent';
import type { ParagraphAlignment, TextStyle } from './textParagraph';
import {
  createClearingBreakRun,
  createRunProperties,
  createTextRun,
  hasParagraphKeepNext,
  readParagraphAlignment,
  readParagraphStyleId,
  readTextStyle,
  setParagraphAlignment,
  setParagraphKeepNext,
} from './textParagraph';
import { createElement, findElements, findFirstElement, getChildElements, isElement } from './xml';

/** Where the text attached to an image is: in the image paragraph (beside it), above or below it. */
type TextLocation = 'same' | 'above' | 'below';

export interface ImageFile {
  data: Uint8Array;
  extension: ImageExtension;
}

export interface ImageBlockDetails {
  /** Width of the image as a fraction (0-1] of the page content width. */
  widthRatio: number;
  alignment: ParagraphAlignment;
  /** Where the attached text is. A floating image reads as "beside" even with no text. */
  textPlacement: TextPlacement;
  /** Index of the paragraph with the attached text above or below the image, or null. */
  textBlockIndex: number | null;
  /** The picture, or null when it is outside the document or in a format the app cannot show (EMF, SVG…). */
  file: ImageFile | null;
}

/** The text attached to an image block and the image itself. */
export interface ImageBlockContent {
  text: string;
  style: Required<TextStyle>;
  alignment: ParagraphAlignment | null;
  image: ImageBlockDetails;
}

/** The new state of an image and of the text attached to it. */
export interface ImageBlockEdit {
  /** Text attached to the image; an empty text removes it. */
  text: string;
  /** New bold, color and highlight of the text. The current formatting is kept when omitted. */
  textStyle?: TextStyle;
  /** New alignment of the text. The current alignment is kept when omitted. */
  textAlignment?: ParagraphAlignment;
  /** Text below the image, above it or beside it. */
  textPlacement: TextPlacement;
  /** New width as a fraction (0-1] of the page content width. The current size is kept when omitted. */
  widthRatio?: number;
  /** New position of the image. The current position is kept when omitted. */
  alignment?: ParagraphAlignment;
  /** A different picture (or the same one rotated) in place of the current one. */
  replacement?: InsertImage | null;
  /** Removes the picture; the attached text stays where it is. */
  removeImage?: boolean;
}

interface ImageBlock {
  paragraph: Element;
  /** The run with the drawing. */
  run: Element;
  /** wp:inline or wp:anchor. */
  frame: Element;
  blip: Element;
  isFloating: boolean;
  textLocation: TextLocation | null;
  /** The paragraph with the attached text above or below the image. */
  textParagraph: Element | null;
}

/** Paragraph styles Word uses for image captions (English and Portuguese style ids). */
const CAPTION_STYLE_IDS = ['caption', 'legenda'];
/** Paragraph properties a text paragraph does not take from the image paragraph it comes from. */
const NOT_COPIED_PARAGRAPH_PROPERTIES = ['keepNext', 'jc', 'sectPr', 'pPrChange'];

/**
 * Reads an image block: a paragraph with exactly one picture and no other media. Its attached text is the text
 * beside the floating picture, or the text paragraph linked to it: the paragraph below when the image keeps with
 * the next one (w:keepNext) or is followed by a caption, otherwise the paragraph above that keeps with the image.
 * Returns null for any other block, including a picture in the middle of a text.
 */
export async function readImageBlockContent(docxPackage: DocxPackage, blockIndex: number): Promise<ImageBlockContent | null> {
  const { document } = docxPackage;
  const blocks = getBodyBlocks(document);
  const block = findImageBlock(blocks, blockIndex);
  if (!block) {
	return null;
  }

  const holder = block.textLocation === 'same' ? block.paragraph : block.textParagraph;
  const extent = readDrawingExtent(block.frame);
  const maxWidth = getMaxImageWidthEmu(document);
  return {
	text: holder ? extractParagraphText(holder) : '',
	style: readTextStyle(holder ? findTemplateRunProperties(holder) : null),
	alignment: holder ? readParagraphAlignment(holder) : null,
	image: {
	  widthRatio: extent ? Math.min(1, extent.cx / maxWidth) : 1,
	  alignment: readImageAlignment(block),
	  textPlacement: block.isFloating ? 'beside' : block.textLocation === 'above' ? 'above' : 'below',
	  textBlockIndex: block.textParagraph ? blocks.indexOf(block.textParagraph) : null,
	  file: await readImageFile(docxPackage, block.blip),
	},
  };
}

/**
 * Edits an image block (see readImageBlockContent): its picture, size and position, and the text attached to it.
 * Only what changed is rewritten. Text beside the image makes the picture float on its side (a centered one goes left);
 * text above or below goes in a paragraph of its own linked to the image with "keep with next".
 */
export async function editImageBlock(data: Uint8Array, blockIndex: number, edit: ImageBlockEdit): Promise<EditBlockResult> {
  const docxPackage = await loadDocxPackage(data);
  const { document } = docxPackage;
  const block = findImageBlock(getBodyBlocks(document), blockIndex);
  const parent = block?.paragraph.parentNode;
  if (!block || !parent) {
	throw new Error('The selected block is not an image.');
  }

  const touched = [block.paragraph, block.textParagraph];
  if (edit.removeImage) {
	const reference = (block.textLocation === 'below' ? block.textParagraph : block.paragraph)?.nextSibling ?? null;
	removeImage(document, block, edit);
	ensureEndingParagraph(document, parent, reference);
  } else {
	const hasText = edit.text.trim().length > 0;
	const isFloating = hasText ? edit.textPlacement === 'beside' : block.isFloating;
	const location: TextLocation | null = !hasText ? null : isFloating ? 'same' : edit.textPlacement === 'above' ? 'above' : 'below';
	// Read before the text moves: the alignment of an inline picture is the alignment of its paragraph.
	const alignment = edit.alignment ?? readImageAlignment(block);
	touched.push(placeText(document, block, edit, location));
	await updatePicture(docxPackage, block, edit);
	updateLayout(document, block, { isFloating, alignment, isAlignmentChanged: edit.alignment !== undefined });
	if (location === 'below') {
	  setParagraphKeepNext(document, block.paragraph, true);
	} else if (block.textLocation === 'below') {
	  setParagraphKeepNext(document, block.paragraph, false);
	}
  }

  const blocks = getBodyBlocks(document);
  const focusIndex = blocks.findIndex((candidate) => touched.includes(candidate));
  return {
	data: await saveDocxPackage(docxPackage),
	focusIndex: focusIndex >= 0 ? focusIndex : Math.min(blockIndex, blocks.length - 1),
  };
}

function findImageBlock(blocks: Element[], blockIndex: number): ImageBlock | null {
  const paragraph = blocks[blockIndex];
  if (!paragraph || paragraph.namespaceURI !== WORD_NS || paragraph.localName !== 'p') {
	return null;
  }
  const drawings = findElements(paragraph, WORD_NS, 'drawing');
  const hasOtherMedia =
	findElements(paragraph, WORD_NS, 'pict').length > 0 ||
	findElements(paragraph, WORD_NS, 'object').length > 0 ||
	findElements(paragraph, MARKUP_COMPATIBILITY_NS, 'AlternateContent').length > 0;
  if (drawings.length !== 1 || hasOtherMedia) {
	return null;
  }

  const run = drawings[0].parentNode;
  if (!isElement(run) || run.namespaceURI !== WORD_NS || run.localName !== 'r' || run.parentNode !== paragraph) {
	return null;
  }
  const frame = getChildElements(drawings[0]).find(
	(child) => child.namespaceURI === WORD_DRAWING_NS && (child.localName === 'inline' || child.localName === 'anchor'),
  );
  const blip = frame && findFirstElement(frame, PICTURE_NS, 'pic') ? findFirstElement(frame, DRAWING_NS, 'blip') : null;
  if (!frame || !blip) {
	return null;
  }

  const isFloating = frame.localName === 'anchor';
  const base = { paragraph, run, frame, blip, isFloating };
  if (extractParagraphText(paragraph).trim()) {
	// Text around an inline picture is a regular paragraph with an image in it.
	return isFloating ? { ...base, textLocation: 'same', textParagraph: null } : null;
  }
  const below = blocks[blockIndex + 1];
  if (isAttachableText(below) && (hasParagraphKeepNext(paragraph) || isCaption(below))) {
	return { ...base, textLocation: 'below', textParagraph: below };
  }
  const above = blocks[blockIndex - 1];
  if (isAttachableText(above) && (hasParagraphKeepNext(above) || isCaption(above))) {
	return { ...base, textLocation: 'above', textParagraph: above };
  }
  return { ...base, textLocation: null, textParagraph: null };
}

function isAttachableText(block: Element | undefined): block is Element {
  return (
	!!block &&
	block.namespaceURI === WORD_NS &&
	block.localName === 'p' &&
	!containsMedia(block) &&
	!hasSectionBreak(block) &&
	extractParagraphText(block).trim().length > 0
  );
}

function isCaption(paragraph: Element): boolean {
  return CAPTION_STYLE_IDS.includes((readParagraphStyleId(paragraph) ?? '').toLowerCase());
}

function readImageAlignment(block: ImageBlock): ParagraphAlignment {
  if (!block.isFloating) {
	return readParagraphAlignment(block.paragraph) ?? 'left';
  }
  const positionH = getChildElements(block.frame).find(
	(child) => child.namespaceURI === WORD_DRAWING_NS && child.localName === 'positionH',
  );
  const align = positionH ? findFirstElement(positionH, WORD_DRAWING_NS, 'align')?.textContent?.trim() : undefined;
  if (align === 'right' || align === 'outside') {
	return 'right';
  }
  return align === 'center' ? 'center' : 'left';
}

async function readImageFile(docxPackage: DocxPackage, blip: Element): Promise<ImageFile | null> {
  const relationshipId = blip.getAttributeNS(RELATIONSHIPS_NS, 'embed');
  if (!relationshipId) {
	return null;
  }
  const relationships = await readXmlPart(docxPackage.zip, getRelationshipsPath(docxPackage.documentPath));
  const relationship = relationships
	? findElements(relationships, PACKAGE_RELATIONSHIPS_NS, 'Relationship').find(
		(element) => element.getAttribute('Id') === relationshipId,
	  )
	: undefined;
  const target = relationship?.getAttribute('Target');
  if (!relationship || !target || relationship.getAttribute('TargetMode') === 'External') {
	return null;
  }

  let extension: ImageExtension;
  try {
	extension = resolveImageExtension(null, target);
  } catch {
	return null;
  }
  const path = resolvePartPath(getPartDirectory(docxPackage.documentPath), target);
  const file = docxPackage.zip.file(path) ?? docxPackage.zip.file(safeDecode(path));
  return file ? { data: await file.async('uint8array'), extension } : null;
}

/** Resolves a relationship target (relative to the part directory, or absolute from the package root). */
function resolvePartPath(directory: string, target: string): string {
  const segments = (target.startsWith('/') ? target.slice(1) : `${directory}${target}`).split('/');
  const resolved: string[] = [];
  for (const segment of segments) {
	if (segment === '..') {
	  resolved.pop();
	} else if (segment && segment !== '.') {
	  resolved.push(segment);
	}
  }
  return resolved.join('/');
}

function safeDecode(path: string): string {
  try {
	return decodeURIComponent(path);
  } catch {
	return path;
  }
}

/**
 * Writes the attached text where the layout needs it. When it stays in place only the text and its formatting change;
 * when it moves, its formatting and alignment go with it. Returns the text paragraph above or below the image, if any.
 */
function placeText(document: Document, block: ImageBlock, edit: ImageBlockEdit, location: TextLocation | null): Element | null {
  const { paragraph } = block;
  const holder = block.textLocation === 'same' ? paragraph : block.textParagraph;
  if (holder && location === block.textLocation) {
	updateText(document, holder, edit);
	return block.textParagraph;
  }

  const runProperties = holder
	? createTextRunProperties(document, holder, edit.textStyle)
	: createRunProperties(document, edit.textStyle);
  const textAlignment = edit.textAlignment ?? (holder ? readParagraphAlignment(holder) : null);
  const sourceProperties = holder ? findWordChild(holder, 'pPr')?.cloneNode(true) as Element | undefined : undefined;
  if (holder === paragraph) {
	removeParagraphText(paragraph);
  } else if (holder) {
	holder.parentNode?.removeChild(holder);
  }
  if (!location) {
	return null;
  }

  const run = createTextRun(document, edit.text, runProperties);
  if (location === 'same') {
	// Before the break that keeps the next blocks below the image, so the text flows beside it.
	paragraph.insertBefore(run, getChildElements(paragraph).find(isClearingBreakRun) ?? null);
	setParagraphAlignment(document, paragraph, textAlignment ?? 'left');
	return null;
  }

  const textParagraph = createElement(document, 'w:p', {}, [run]);
  if (sourceProperties) {
	getChildElements(sourceProperties)
	  .filter((child) => child.namespaceURI === WORD_NS && NOT_COPIED_PARAGRAPH_PROPERTIES.includes(child.localName ?? ''))
	  .forEach((child) => sourceProperties.removeChild(child));
	textParagraph.insertBefore(sourceProperties, run);
  }
  if (textAlignment) {
	setParagraphAlignment(document, textParagraph, textAlignment);
  }
  if (location === 'above') {
	setParagraphKeepNext(document, textParagraph, true);
  }
  paragraph.parentNode?.insertBefore(textParagraph, location === 'above' ? paragraph : paragraph.nextSibling);
  return textParagraph;
}

function updateText(document: Document, holder: Element, edit: ImageBlockEdit): void {
  if (edit.text !== extractParagraphText(holder) || edit.textStyle) {
	replaceText(document, holder, edit.text, edit.textStyle);
  }
  if (edit.textAlignment) {
	setParagraphAlignment(document, holder, edit.textAlignment);
  }
}

/** Swaps the picture and/or resizes it, keeping its aspect ratio. */
async function updatePicture(docxPackage: DocxPackage, block: ImageBlock, edit: ImageBlockEdit): Promise<void> {
  const { widthRatio, replacement } = edit;
  if (widthRatio !== undefined && !(widthRatio > 0 && widthRatio <= 1)) {
	throw new Error('Image width ratio must be greater than 0 and at most 1.');
  }
  const maxWidth = getMaxImageWidthEmu(docxPackage.document);
  const current = readDrawingExtent(block.frame);
  let extent: ImageExtent | null = null;
  if (replacement) {
	const relationshipId = await addImagePart(docxPackage, replacement);
	const { blip } = block;
	blip.setAttributeNS(RELATIONSHIPS_NS, 'r:embed', relationshipId);
	blip.removeAttributeNS(RELATIONSHIPS_NS, 'link');
	// Effects and alternative formats (such as an SVG version) belong to the old picture, and so does its crop.
	getChildElements(blip).forEach((child) => blip.removeChild(child));
	const crop = findFirstElement(block.frame, DRAWING_NS, 'srcRect');
	crop?.parentNode?.removeChild(crop);
	const ratio = widthRatio ?? replacement.widthRatio ?? (current ? Math.min(1, current.cx / maxWidth) : undefined);
	extent = calculateImageExtent(replacement.widthPx, replacement.heightPx, maxWidth, ratio);
  } else if (widthRatio !== undefined && current) {
	const cx = Math.round(maxWidth * widthRatio);
	extent = { cx, cy: Math.round((current.cy * cx) / current.cx) };
  }
  if (extent) {
	setDrawingExtent(block.frame, extent);
  }
}

interface ImageLayout {
  isFloating: boolean;
  alignment: ParagraphAlignment;
  isAlignmentChanged: boolean;
}

/** Makes the picture inline (on its own line) or floating (with the text beside it) and sets its position. */
function updateLayout(document: Document, block: ImageBlock, layout: ImageLayout): void {
  const { paragraph, run } = block;
  const { isFloating, alignment, isAlignmentChanged } = layout;
  const side = alignment === 'right' ? 'right' : 'left';
  if (isFloating) {
	if (block.isFloating) {
	  if (isAlignmentChanged) {
		setFloatingSide(document, block.frame, side);
	  }
	  return;
	}
	convertToFloatingFrame(document, block.frame, side);
	// The picture goes first so the text flows beside it; the final break keeps the next blocks below it.
	const paragraphProperties = findWordChild(paragraph, 'pPr');
	const start = paragraphProperties ? paragraphProperties.nextSibling : paragraph.firstChild;
	if (start !== run) {
	  paragraph.insertBefore(run, start);
	}
	paragraph.appendChild(getChildElements(paragraph).find(isClearingBreakRun) ?? createClearingBreakRun(document));
	return;
  }

  if (block.isFloating) {
	convertToInlineFrame(document, block.frame);
	getChildElements(paragraph)
	  .filter(isClearingBreakRun)
	  .forEach((breakRun) => paragraph.removeChild(breakRun));
  }
  // An inline picture is placed by the alignment of its paragraph.
  if (isAlignmentChanged || block.isFloating) {
	setParagraphAlignment(document, paragraph, alignment);
  }
}

/**
 * Removes the picture and keeps the attached text where it is. The image paragraph is removed when nothing is left
 * in it (unless it ends a section).
 */
function removeImage(document: Document, block: ImageBlock, edit: ImageBlockEdit): void {
  const { paragraph } = block;
  paragraph.removeChild(block.run);
  getChildElements(paragraph)
	.filter(isClearingBreakRun)
	.forEach((breakRun) => paragraph.removeChild(breakRun));

  const hasText = edit.text.trim().length > 0;
  const { textParagraph } = block;
  if (textParagraph) {
	if (hasText) {
	  updateText(document, textParagraph, edit);
	  if (block.textLocation === 'above') {
		setParagraphKeepNext(document, textParagraph, false);
	  }
	} else {
	  textParagraph.parentNode?.removeChild(textParagraph);
	}
  } else if (hasText) {
	// The image paragraph becomes a text paragraph.
	updateText(document, paragraph, edit);
	return;
  } else {
	removeParagraphText(paragraph);
  }

  if (!extractParagraphText(paragraph).trim() && !containsMedia(paragraph) && !hasSectionBreak(paragraph)) {
	paragraph.parentNode?.removeChild(paragraph);
  }
}
