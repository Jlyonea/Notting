import type { Element } from '@xmldom/xmldom';

import { getBodyBlocks } from './bodyBlocks';
import { loadDocxPackage, saveDocxPackage } from './docxPackage';
import type { InsertImage } from './imageParagraph';
import {
  addImagePart,
  calculateImageExtent,
  createImageParagraph,
  getMaxImageWidthEmu,
  getNextDrawingId,
} from './imageParagraph';
import type { TextStyle } from './textParagraph';
import { createTextParagraph } from './textParagraph';

export type InsertPosition = 'before' | 'after';

export interface InsertContent {
  position: InsertPosition;
  text?: string;
  textStyle?: TextStyle;
  image?: InsertImage | null;
}

export interface InsertContentRequest extends InsertContent {
  blockIndex: number;
}

export interface InsertContentResult {
  data: Uint8Array;
  firstInsertedIndex: number;
}

/**
 * Inserts an image and/or a text paragraph (in this order) before or after the selected body block.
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
  if (request.image) {
	const relationshipId = await addImagePart(docxPackage, request.image);
	const drawingId = await getNextDrawingId(docxPackage);
	const extent = calculateImageExtent(
	  request.image.widthPx,
	  request.image.heightPx,
	  getMaxImageWidthEmu(document),
	  request.image.widthRatio,
	);
	newParagraphs.push(createImageParagraph(document, { relationshipId, drawingId, extent }));
  }
  if (request.text?.trim()) {
	newParagraphs.push(createTextParagraph(document, request.text, request.textStyle));
  }
  if (newParagraphs.length === 0) {
	throw new Error('Nothing to insert: provide a text or an image.');
  }

  const reference = request.position === 'before' ? target : target.nextSibling;
  newParagraphs.forEach((paragraph) => parent.insertBefore(paragraph, reference));

  return {
	data: await saveDocxPackage(docxPackage),
	firstInsertedIndex: request.position === 'before' ? request.blockIndex : request.blockIndex + 1,
  };
}
