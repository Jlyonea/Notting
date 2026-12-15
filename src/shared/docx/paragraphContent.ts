import type { Document, Element, Node } from '@xmldom/xmldom';

import { getBodyBlocks } from './bodyBlocks';
import { MARKUP_COMPATIBILITY_NS, WORD_NS } from './namespaces';
import type { TextStyle } from './textParagraph';
import { applyTextStyle, createTextRun } from './textParagraph';
import { createElement, findElements, findFirstElement, getChildElements, isElement } from './xml';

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
 * Replaces the text runs of a paragraph by one run, keeping media, clearing breaks and the other kept children.
 * The run gets the formatting of the first text run (or of the paragraph mark) plus the given style.
 */
export function replaceText(document: Document, paragraph: Element, text: string, style: TextStyle | undefined): void {
  const runProperties = createTextRunProperties(document, paragraph, style);
  const removed = takeTextChildren(paragraph);
  const newRun = createTextRun(document, text, runProperties);
  paragraph.insertBefore(newRun, removed[0] ?? null);
  removed.forEach((child) => paragraph.removeChild(child));
}

/**
 * Removes the text of a paragraph, keeping media, clearing breaks and the other kept children.
 */
export function removeParagraphText(paragraph: Element): void {
  takeTextChildren(paragraph).forEach((child) => paragraph.removeChild(child));
}

/**
 * Returns the run properties for a new text run of the paragraph: the formatting of its first text run
 * (or of the paragraph mark when there is no text) plus the given style.
 */
export function createTextRunProperties(document: Document, paragraph: Element, style: TextStyle | undefined): Element | null {
  const templateProperties = findTemplateRunProperties(paragraph);
  return style ? applyTextStyle(document, templateProperties, style) : templateProperties;
}

/**
 * Strips the text kept in runs that hold media and returns the other text children (runs, hyperlinks, fields).
 */
function takeTextChildren(paragraph: Element): Element[] {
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
  return removed;
}

/**
 * Adds an empty paragraph when the body has no block left or ends with a table, as Word requires.
 */
export function ensureEndingParagraph(document: Document, parent: Node, fallbackReference: Node | null): void {
  const blocks = getBodyBlocks(document);
  const lastBlock = blocks[blocks.length - 1];
  if (!lastBlock || lastBlock.localName === 'tbl') {
	parent.insertBefore(createElement(document, 'w:p'), lastBlock ? lastBlock.nextSibling : fallbackReference);
  }
}

export function hasSectionBreak(paragraph: Element): boolean {
  const paragraphProperties = findWordChild(paragraph, 'pPr');
  return !!paragraphProperties && !!findFirstElement(paragraphProperties, WORD_NS, 'sectPr');
}

export function isMarkupCompatibility(element: Element): boolean {
  return element.namespaceURI === MARKUP_COMPATIBILITY_NS;
}

function isMediaElement(element: Element): boolean {
  return isMarkupCompatibility(element) || (element.namespaceURI === WORD_NS && MEDIA_ELEMENTS.includes(element.localName ?? ''));
}

export function containsMedia(element: Element): boolean {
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
export function isClearingBreakRun(element: Element): boolean {
  if (element.namespaceURI !== WORD_NS || element.localName !== 'r') {
	return false;
  }
  const content = getChildElements(element).filter((child) => !(child.namespaceURI === WORD_NS && child.localName === 'rPr'));
  return content.length > 0 && content.every(isClearingBreak);
}

/**
 * Returns a copy of the formatting of the first text run, or of the paragraph mark when there is no text.
 * Revision marks are left out. Returns null when there is no formatting.
 */
export function findTemplateRunProperties(paragraph: Element): Element | null {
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

export function findWordChild(parent: Element, localName: string): Element | undefined {
  return getChildElements(parent).find((child) => isWordElement(child, localName));
}

export function isWordElement(element: Element, localName: string): boolean {
  return element.namespaceURI === WORD_NS && element.localName === localName;
}
