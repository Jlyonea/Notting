import type { Document, Element } from '@xmldom/xmldom';

import { getBodyBlocks } from './bodyBlocks';
import { loadDocxPackage, saveDocxPackage } from './docxPackage';
import type { ImageBlockDetails } from './imageBlock';
import { readImageBlockContent } from './imageBlock';
import type { InsertImage } from './imageParagraph';
import { addImageDrawing, createFloatingImageRun, createImageParagraph } from './imageParagraph';
import type { TextPlacement } from './insertContent';
import {
  containsMedia,
  ensureEndingParagraph,
  extractParagraphText,
  findTemplateRunProperties,
  findWordChild,
  hasSectionBreak,
  isClearingBreakRun,
  replaceText,
} from './paragraphContent';
import type { ParagraphAlignment, TextStyle } from './textParagraph';
import {
  createClearingBreakRun,
  readParagraphAlignment,
  readTextStyle,
  setParagraphAlignment,
  setParagraphKeepNext,
} from './textParagraph';
import { getChildElements } from './xml';

export { extractParagraphText } from './paragraphContent';

export type BlockKind = 'paragraph' | 'table' | 'contentControl';

/** Why a block cannot be edited or deleted. */
export type BlockRestriction = 'table' | 'contentControl' | 'sectionBreak';

export interface BlockDetails {
  kind: BlockKind;
  /** The paragraph text; for an image block, the text attached to the image. */
  text: string;
  /** Bold, color and highlight set on the first text run (or on the paragraph mark when there is no text). */
  style: Required<TextStyle>;
  /** Alignment set on the paragraph, or null when the paragraph style decides. */
  alignment: ParagraphAlignment | null;
  /** Set when the block is a picture on its own (edited with editImageBlock); null otherwise. */
  image: ImageBlockDetails | null;
  editRestriction: BlockRestriction | null;
  deleteRestriction: BlockRestriction | null;
}

/** The new content of an edited paragraph. */
export interface ParagraphEdit {
  text: string;
  /** New bold, color and highlight of the text. The current formatting is kept when omitted. */
  textStyle?: TextStyle;
  /** New alignment of the paragraph. The current alignment is kept when omitted. */
  textAlignment?: ParagraphAlignment;
  /** Image added to the paragraph; the images it already has are kept. */
  image?: InsertImage | null;
  /** Text below the new image (default), above it or beside it. */
  textPlacement?: TextPlacement;
}

export interface EditBlockResult {
  data: Uint8Array;
  focusIndex: number;
}

const NO_FORMATTING: Pick<BlockDetails, 'style' | 'alignment' | 'image'> = {
  style: { bold: false, color: null, highlight: null },
  alignment: null,
  image: null,
};

export async function getBlockDetails(data: Uint8Array, blockIndex: number): Promise<BlockDetails> {
  const docxPackage = await loadDocxPackage(data);
  const details = describeBlock(getBlock(docxPackage.document, blockIndex));
  const imageContent = details.kind === 'paragraph' ? await readImageBlockContent(docxPackage, blockIndex) : null;
  return imageContent ? { ...details, ...imageContent } : details;
}

export function describeBlock(block: Element): BlockDetails {
  if (block.localName === 'tbl') {
	return { kind: 'table', text: '', ...NO_FORMATTING, editRestriction: 'table', deleteRestriction: null };
  }
  if (block.localName === 'sdt') {
	return { kind: 'contentControl', text: '', ...NO_FORMATTING, editRestriction: 'contentControl', deleteRestriction: null };
  }
  return {
	kind: 'paragraph',
	text: extractParagraphText(block),
	style: readTextStyle(findTemplateRunProperties(block)),
	alignment: readParagraphAlignment(block),
	image: null,
	editRestriction: null,
	deleteRestriction: hasSectionBreak(block) ? 'sectionBreak' : null,
  };
}

/**
 * Edits a paragraph, keeping its paragraph properties, bookmarks and images.
 * When the text or its formatting changes, the text becomes a single run with the formatting of the first text run
 * (or of the paragraph mark when there is no text) plus the new formatting; otherwise the runs are kept as they are.
 * A new image goes in a paragraph of its own above the paragraph (text below it) or below it (text above it), linked to
 * the text with "keep with next" (see editImageBlock).
 * With the text beside it, the image floats at the start of the paragraph and a final break keeps the next blocks below it.
 */
export async function editParagraph(data: Uint8Array, blockIndex: number, edit: ParagraphEdit): Promise<EditBlockResult> {
  const docxPackage = await loadDocxPackage(data);
  const { document } = docxPackage;
  const paragraph = getBlock(document, blockIndex);
  if (paragraph.localName !== 'p') {
	throw new Error('Only paragraphs can be edited.');
  }

  if (edit.text !== extractParagraphText(paragraph) || edit.textStyle) {
	replaceText(document, paragraph, edit.text, edit.textStyle);
  }
  if (edit.textAlignment) {
	setParagraphAlignment(document, paragraph, edit.textAlignment);
  }

  const { image } = edit;
  if (!image) {
	return { data: await saveDocxPackage(docxPackage), focusIndex: blockIndex };
  }
  const drawing = await addImageDrawing(docxPackage, image);
  if (edit.textPlacement === 'beside' && edit.text.trim()) {
	const side = image.alignment === 'right' ? 'right' : 'left';
	const paragraphProperties = findWordChild(paragraph, 'pPr');
	const start = paragraphProperties ? paragraphProperties.nextSibling : paragraph.firstChild;
	paragraph.insertBefore(createFloatingImageRun(document, { ...drawing, side }), start);
	if (!getChildElements(paragraph).some(isClearingBreakRun)) {
	  paragraph.appendChild(createClearingBreakRun(document));
	}
	return { data: await saveDocxPackage(docxPackage), focusIndex: blockIndex };
  }
  const imageParagraph = createImageParagraph(document, { ...drawing, alignment: image.alignment });
  const isImageBelow = edit.textPlacement === 'above';
  // "Keep with next" links the image to its text, so it can be edited with the image later.
  setParagraphKeepNext(document, isImageBelow ? paragraph : imageParagraph, true);
  paragraph.parentNode?.insertBefore(imageParagraph, isImageBelow ? paragraph.nextSibling : paragraph);
  return { data: await saveDocxPackage(docxPackage), focusIndex: blockIndex };
}

/**
 * Deletes a body block. The document always keeps at least one paragraph and never ends with a table.
 */
export async function deleteBlock(data: Uint8Array, blockIndex: number): Promise<EditBlockResult> {
  const docxPackage = await loadDocxPackage(data);
  const { document } = docxPackage;
  const block = getBlock(document, blockIndex);
  const restriction = describeBlock(block).deleteRestriction;
  if (restriction) {
	throw new Error(`This block cannot be deleted (${restriction}).`);
  }

  const parent = block.parentNode;
  if (!parent) {
	throw new Error(`Block index ${blockIndex} is out of range.`);
  }

  const nextSibling = block.nextSibling;
  parent.removeChild(block);
  ensureEndingParagraph(document, parent, nextSibling);

  const count = getBodyBlocks(document).length;
  return { data: await saveDocxPackage(docxPackage), focusIndex: Math.min(blockIndex, count - 1) };
}

/**
 * True for an empty line: a paragraph with no visible text, no images, no line or page break and no section break.
 */
export function isBlankParagraph(block: Element): boolean {
  if (block.localName !== 'p' || containsMedia(block) || hasSectionBreak(block)) {
	return false;
  }
  const text = extractParagraphText(block);
  return !text.includes('\n') && !text.trim();
}

function getBlock(document: Document, blockIndex: number): Element {
  const block = getBodyBlocks(document)[blockIndex];
  if (!block) {
	throw new Error(`Block index ${blockIndex} is out of range.`);
  }
  return block;
}
