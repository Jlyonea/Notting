import type { Element } from '@xmldom/xmldom';

import { getBodyBlocks } from './bodyBlocks';
import { loadDocxPackage, saveDocxPackage } from './docxPackage';
import { isBlankParagraph } from './editBlock';
import type { InsertImage } from './imageParagraph';
import {
  addImagePart,
  calculateImageExtent,
  createFloatingImageRun,
  createImageParagraph,
  getMaxImageWidthEmu,
  getNextDrawingId,
} from './imageParagraph';
import type { ParagraphAlignment, TextStyle } from './textParagraph';
import { createClearingBreakRun, createTextParagraph } from './textParagraph';

export type InsertPosition = 'before' | 'after';

/** Where the text goes when an image is inserted with it. */
export type TextPlacement = 'below' | 'above' | 'beside';

export interface InsertContent {
  position: InsertPosition;
  text?: string;
  textStyle?: TextStyle;
  /** Alignment of the text paragraph. The paragraph style decides when omitted. */
  textAlignment?: ParagraphAlignment;
  /**
   * Text below the image (default), above it or beside it. Beside makes the image float on its alignment side
   * (a centered image floats on the left) with the text flowing next to it in the same paragraph.
   */
  textPlacement?: TextPlacement;
  image?: InsertImage | null;
  /** Writes on the selected empty line: the content takes its place instead of pushing it down. */
  replaceBlank?: boolean;
}

export interface InsertContentRequest extends InsertContent {
  blockIndex: number;
}

export interface InsertContentResult {
  data: Uint8Array;
  firstInsertedIndex: number;
}

/**
 * Inserts an image and/or a text paragraph before or after the selected body block. The text goes below the image
 * unless textPlacement is "above" or "beside"; beside creates a single paragraph that ends with a break clearing the image,
 * so the next blocks start below it.
 * With replaceBlank, an empty selected line is replaced by the content; a block that is not an empty line is kept.
 * Every other part of the document is kept as is.
 */
export async function insertContent(data: Uint8Array, request: InsertContentRequest): Promise<InsertContentResult> {
  const docxPackage = await loadDocxPackage(data);
  const { document } = docxPackage;

  const target = getBodyBlocks(document)[request.blockIndex];
  const parent = target?.parentNode;
  if (!target || !parent) {
	throw new Error(`Block index ${request.blockIndex} is out of range.`);
  }

  const newParagraphs: Element[] = [];
  const hasText = !!request.text?.trim();
  if (request.image) {
	const relationshipId = await addImagePart(docxPackage, request.image);
	const drawingId = await getNextDrawingId(docxPackage);
	const extent = calculateImageExtent(
	  request.image.widthPx,
	  request.image.heightPx,
	  getMaxImageWidthEmu(document),
	  request.image.widthRatio,
	);
	if (hasText && request.textPlacement === 'beside') {
	  const side = request.image.alignment === 'right' ? 'right' : 'left';
	  const paragraph = createTextParagraph(document, request.text ?? '', request.textStyle, request.textAlignment);
	  // The text run is the last child: the image goes right before it.
	  paragraph.insertBefore(
		createFloatingImageRun(document, { relationshipId, drawingId, extent, side }),
		paragraph.lastChild,
	  );
	  paragraph.appendChild(createClearingBreakRun(document));
	  newParagraphs.push(paragraph);
	} else {
	  newParagraphs.push(
		createImageParagraph(document, { relationshipId, drawingId, extent, alignment: request.image.alignment }),
	  );
	}
  }
  if (hasText && !(request.image && request.textPlacement === 'beside')) {
	const textParagraph = createTextParagraph(document, request.text ?? '', request.textStyle, request.textAlignment);
	if (request.textPlacement === 'above') {
	  newParagraphs.unshift(textParagraph);
	} else {
	  newParagraphs.push(textParagraph);
	}
  }
  if (newParagraphs.length === 0) {
	throw new Error('Nothing to insert: provide a text or an image.');
  }

  const reference = request.position === 'before' ? target : target.nextSibling;
  newParagraphs.forEach((paragraph) => parent.insertBefore(paragraph, reference));
  const replacedBlank = request.replaceBlank === true && isBlankParagraph(target);
  if (replacedBlank) {
	parent.removeChild(target);
  }

  return {
	data: await saveDocxPackage(docxPackage),
	firstInsertedIndex: request.position === 'before' || replacedBlank ? request.blockIndex : request.blockIndex + 1,
  };
}
