import type { Document, Element } from '@xmldom/xmldom';

import { createElement } from './xml';

const INVALID_XML_CHARACTERS = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g;
const HEX_COLOR = /^[0-9A-F]{6}$/;

export type HighlightColor = 'yellow' | 'green' | 'cyan' | 'magenta';

/** Horizontal position of a paragraph on the page (w:jc). */
export type ParagraphAlignment = 'left' | 'center' | 'right';

const PARAGRAPH_ALIGNMENTS: ParagraphAlignment[] = ['left', 'center', 'right'];

export interface TextStyle {
  bold?: boolean;
  /** Hex color without "#" (e.g. "C62828"), or null for the automatic color. */
  color?: string | null;
  highlight?: HighlightColor | null;
}

/**
 * Creates the run properties for the given style, or null when the style has no formatting.
 * The children follow the order required by the OOXML schema (b, color, highlight).
 */
export function createRunProperties(document: Document, style: TextStyle | undefined): Element | null {
  const children: Element[] = [];
  if (style?.bold) {
	children.push(createElement(document, 'w:b'));
  }
  if (style?.color) {
	const color = style.color.replace(/^#/, '').toUpperCase();
	if (!HEX_COLOR.test(color)) {
	  throw new Error(`Invalid text color: ${style.color}.`);
	}
	children.push(createElement(document, 'w:color', { 'w:val': color }));
  }
  if (style?.highlight) {
	children.push(createElement(document, 'w:highlight', { 'w:val': style.highlight }));
  }
  return children.length > 0 ? createElement(document, 'w:rPr', {}, children) : null;
}

/**
 * Creates a run with the text, using line breaks for new lines and tab elements for tab characters.
 * The run properties element, when given, is added as the first child of the run.
 */
export function createTextRun(document: Document, text: string, runProperties: Element | null = null): Element {
  const lines = text.replace(INVALID_XML_CHARACTERS, '').replace(/\r\n?/g, '\n').split('\n');
  const runChildren: Element[] = runProperties ? [runProperties] : [];

  lines.forEach((line, lineIndex) => {
	if (lineIndex > 0) {
	  runChildren.push(createElement(document, 'w:br'));
	}
	const segments = line.split('\t');
	segments.forEach((segment, segmentIndex) => {
	  if (segmentIndex > 0) {
		runChildren.push(createElement(document, 'w:tab'));
	  }
	  if (segment || segments.length === 1) {
		const textElement = createElement(document, 'w:t', { 'xml:space': 'preserve' });
		textElement.appendChild(document.createTextNode(segment));
		runChildren.push(textElement);
	  }
	});
  });

  return createElement(document, 'w:r', {}, runChildren);
}

/**
 * Creates a run with a line break that moves what follows below any floating image (w:clear="all").
 */
export function createClearingBreakRun(document: Document): Element {
  return createElement(document, 'w:r', {}, [createElement(document, 'w:br', { 'w:type': 'textWrapping', 'w:clear': 'all' })]);
}

/**
 * Creates the paragraph properties with the alignment, or null when no alignment is given (the style decides).
 */
export function createParagraphProperties(document: Document, alignment: ParagraphAlignment | undefined): Element | null {
  if (alignment === undefined) {
	return null;
  }
  if (!PARAGRAPH_ALIGNMENTS.includes(alignment)) {
	throw new Error(`Invalid paragraph alignment: ${String(alignment)}.`);
  }
  return createElement(document, 'w:pPr', {}, [createElement(document, 'w:jc', { 'w:val': alignment })]);
}

/**
 * Creates a paragraph (default paragraph style) with one line per text line, separated by line breaks.
 */
export function createTextParagraph(
  document: Document,
  text: string,
  style?: TextStyle,
  alignment?: ParagraphAlignment,
): Element {
  const paragraphProperties = createParagraphProperties(document, alignment);
  const run = createTextRun(document, text, createRunProperties(document, style));
  return createElement(document, 'w:p', {}, paragraphProperties ? [paragraphProperties, run] : [run]);
}
