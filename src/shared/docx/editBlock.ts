import type { Document, Element, Node } from '@xmldom/xmldom';

import { getBodyBlocks } from './bodyBlocks';
import { loadDocxPackage, saveDocxPackage } from './docxPackage';
import { MARKUP_COMPATIBILITY_NS, WORD_NS } from './namespaces';
import { createTextRun } from './textParagraph';
import { createElement, findElements, findFirstElement, getChildElements, isElement } from './xml';

export type BlockKind = 'paragraph' | 'table' | 'contentControl';

/** Why a block cannot be edited or deleted. */
export type BlockRestriction = 'table' | 'contentControl' | 'sectionBreak';

export interface BlockDetails {
  kind: BlockKind;
  text: string;
  editRestriction: BlockRestriction | null;
  deleteRestriction: BlockRestriction | null;
}

export interface EditBlockResult {
  data: Uint8Array;
  focusIndex: number;
}

/** Paragraph children that are kept when the paragraph text is replaced. */
const KEPT_PARAGRAPH_CHILDREN = [
  'pPr',
  'bookmarkStart',
  'bookmarkEnd',
  'commentRangeStart',
  'commentRangeEnd',
  'permStart',
  'permEnd',
];
const MEDIA_ELEMENTS = ['drawing', 'pict', 'object'];
const SKIPPED_TEXT_CONTAINERS = ['pPr', 'rPr', 'drawing', 'pict', 'object', 'txbxContent'];
const TEXT_ELEMENTS = ['t', 'tab', 'br', 'cr'];
const CLEARING_BREAK_VALUES = ['left', 'right', 'all'];
const NON_RUN_PROPERTIES = ['ins', 'del', 'moveFrom', 'moveTo', 'rPrChange'];

export async function getBlockDetails(data: Uint8Array, blockIndex: number): Promise<BlockDetails> {
  const { document } = await loadDocxPackage(data);
  return describeBlock(getBlock(document, blockIndex));
}

export function describeBlock(block: Element): BlockDetails {
  if (block.localName === 'tbl') {
	return { kind: 'table', text: '', editRestriction: 'table', deleteRestriction: null };
  }
  if (block.localName === 'sdt') {
	return { kind: 'contentControl', text: '', editRestriction: 'contentControl', deleteRestriction: null };
  }
  return {
	kind: 'paragraph',
	text: extractParagraphText(block),
	editRestriction: null,
	deleteRestriction: hasSectionBreak(block) ? 'sectionBreak' : null,
  };
}

/**
 * Returns the visible text of a paragraph: tabs become "\t" and line breaks become "\n".
 * Text inside images, shapes and text boxes is ignored.
 */
export function extractParagraphText(paragraph: Element): string {
  let text = '';
  const visit = (node: Node) => {
	if (!isElement(node)) {
	  return;
	}
	if (isMarkupCompatibility(node) || (node.namespaceURI === WORD_NS && SKIPPED_TEXT_CONTAINERS.includes(node.localName ?? ''))) {
	  return;
	}
	if (node.namespaceURI === WORD_NS) {
	  if (node.localName === 't') {
		text += node.textContent ?? '';
		return;
	  }
	  if (node.localName === 'tab') {
		text += '\t';
		return;
	  }
	  if (node.localName === 'br' || node.localName === 'cr') {
		if (!isClearingBreak(node)) {
		  text += '\n';
		}
		return;
	  }
	}
	for (let i = 0; i < node.childNodes.length; i++) {
	  visit(node.childNodes.item(i));
	}
  };
  getChildElements(paragraph).forEach(visit);
  return text;
}

/**
 * Replaces the text of a paragraph, keeping its paragraph properties, bookmarks and images.
 * The new text uses the formatting of the first text run (or of the paragraph mark when there is no text).
 */
export async function replaceParagraphText(data: Uint8Array, blockIndex: number, text: string): Promise<EditBlockResult> {
  const docxPackage = await loadDocxPackage(data);
  const { document } = docxPackage;
  const paragraph = getBlock(document, blockIndex);
  if (paragraph.localName !== 'p') {
	throw new Error('Only paragraphs can be edited.');
  }

  const runProperties = findTemplateRunProperties(paragraph);
  const removed: Element[] = [];
  for (const child of getChildElements(paragraph)) {
	if (child.namespaceURI === WORD_NS && KEPT_PARAGRAPH_CHILDREN.includes(child.localName ?? '')) {
	  continue;
	}
	if (isClearingBreakRun(child)) {
	  // Layout, not text: keeps the next blocks below a floating image.
	  continue;
	}
	if (containsMedia(child)) {
	  removeTextOutsideMedia(child);
	} else {
	  removed.push(child);
	}
  }

  const newRun = createTextRun(document, text, runProperties);
  paragraph.insertBefore(newRun, removed[0] ?? null);
  removed.forEach((child) => paragraph.removeChild(child));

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
  const remaining = getBodyBlocks(document);
  const lastBlock = remaining[remaining.length - 1];
  if (!lastBlock || lastBlock.localName === 'tbl') {
	parent.insertBefore(createElement(document, 'w:p'), lastBlock ? lastBlock.nextSibling : nextSibling);
  }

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

function hasSectionBreak(paragraph: Element): boolean {
  const paragraphProperties = findWordChild(paragraph, 'pPr');
  return !!paragraphProperties && !!findFirstElement(paragraphProperties, WORD_NS, 'sectPr');
}

function isMarkupCompatibility(element: Element): boolean {
  return element.namespaceURI === MARKUP_COMPATIBILITY_NS;
}

function isMediaElement(element: Element): boolean {
  return isMarkupCompatibility(element) || (element.namespaceURI === WORD_NS && MEDIA_ELEMENTS.includes(element.localName ?? ''));
}

function containsMedia(element: Element): boolean {
  if (isMediaElement(element)) {
	return true;
  }
  return getChildElements(element).some(containsMedia);
}

function isInsideMedia(element: Element, root: Element): boolean {
  let current = element.parentNode;
  while (current && current !== root) {
	if (isElement(current) && isMediaElement(current)) {
	  return true;
	}
	current = current.parentNode;
  }
  return false;
}

function removeTextOutsideMedia(root: Element): void {
  TEXT_ELEMENTS.flatMap((name) => findElements(root, WORD_NS, name))
	.filter((element) => !isInsideMedia(element, root) && !isClearingBreak(element))
	.forEach((element) => element.parentNode?.removeChild(element));
}

/** A line break that moves the text below floating images (w:clear left, right or all). */
function isClearingBreak(element: Element): boolean {
  return (
	element.namespaceURI === WORD_NS &&
	element.localName === 'br' &&
	CLEARING_BREAK_VALUES.includes(element.getAttributeNS(WORD_NS, 'clear') ?? '')
  );
}

/** A run that only holds clearing breaks (and its formatting). */
function isClearingBreakRun(element: Element): boolean {
  if (element.namespaceURI !== WORD_NS || element.localName !== 'r') {
	return false;
  }
  const content = getChildElements(element).filter((child) => !(child.namespaceURI === WORD_NS && child.localName === 'rPr'));
  return content.length > 0 && content.every(isClearingBreak);
}

function findTemplateRunProperties(paragraph: Element): Element | null {
  const textRun = findElements(paragraph, WORD_NS, 'r').find(
	(run) =>
	  !isInsideMedia(run, paragraph) &&
	  getChildElements(run).some((child) => child.namespaceURI === WORD_NS && child.localName === 't'),
  );
  const template = textRun ? findWordChild(textRun, 'rPr') : findParagraphMarkProperties(paragraph);
  if (!template) {
	return null;
  }

  const clone = template.cloneNode(true) as Element;
  getChildElements(clone)
	.filter((child) => child.namespaceURI === WORD_NS && NON_RUN_PROPERTIES.includes(child.localName ?? ''))
	.forEach((child) => clone.removeChild(child));
  return getChildElements(clone).length > 0 ? clone : null;
}

function findParagraphMarkProperties(paragraph: Element): Element | undefined {
  const paragraphProperties = findWordChild(paragraph, 'pPr');
  return paragraphProperties ? findWordChild(paragraphProperties, 'rPr') : undefined;
}

function findWordChild(parent: Element, localName: string): Element | undefined {
  return getChildElements(parent).find((child) => child.namespaceURI === WORD_NS && child.localName === localName);
}
