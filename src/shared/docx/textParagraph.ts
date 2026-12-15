import type { Document, Element } from '@xmldom/xmldom';

import { WORD_NS } from './namespaces';
import { createElement, getChildElements } from './xml';

const INVALID_XML_CHARACTERS = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g;
const HEX_COLOR = /^[0-9A-F]{6}$/;

export type HighlightColor = 'yellow' | 'green' | 'cyan' | 'magenta';

/** Horizontal position of a paragraph on the page (w:jc). */
export type ParagraphAlignment = 'left' | 'center' | 'right';

const PARAGRAPH_ALIGNMENTS: ParagraphAlignment[] = ['left', 'center', 'right'];

const HIGHLIGHT_COLORS: HighlightColor[] = ['yellow', 'green', 'cyan', 'magenta'];

/** w:jc values read as one of the supported alignments (start and end are the left and right of a left-to-right text). */
const ALIGNMENT_VALUES: Record<string, ParagraphAlignment> = {
  left: 'left',
  start: 'left',
  center: 'center',
  right: 'right',
  end: 'right',
};

const FALSE_VALUES = ['0', 'false', 'off'];

/** Order of the run properties required by the OOXML schema. */
const RUN_PROPERTY_ORDER = [
  'rStyle', 'rFonts', 'b', 'bCs', 'i', 'iCs', 'caps', 'smallCaps', 'strike', 'dstrike', 'outline', 'shadow', 'emboss',
  'imprint', 'noProof', 'snapToGrid', 'vanish', 'webHidden', 'color', 'spacing', 'w', 'kern', 'position', 'sz', 'szCs',
  'highlight', 'u', 'effect', 'bdr', 'shd', 'fitText', 'vertAlign', 'rtl', 'cs', 'em', 'lang', 'eastAsianLayout',
  'specVanish', 'oMath',
];

/** Order of the paragraph properties required by the OOXML schema. */
const PARAGRAPH_PROPERTY_ORDER = [
  'pStyle', 'keepNext', 'keepLines', 'pageBreakBefore', 'framePr', 'widowControl', 'numPr', 'suppressLineNumbers', 'pBdr',
  'shd', 'tabs', 'suppressAutoHyphens', 'kinsoku', 'wordWrap', 'overflowPunct', 'topLinePunct', 'autoSpaceDE',
  'autoSpaceDN', 'bidi', 'adjustRightInd', 'snapToGrid', 'spacing', 'ind', 'contextualSpacing', 'mirrorIndents',
  'suppressOverlap', 'jc', 'textDirection', 'textAlignment', 'textboxTightWrap', 'outlineLvl', 'divId', 'cnfStyle',
  'rPr', 'sectPr', 'pPrChange',
];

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
 * Reads the bold, color and highlight set directly on the run properties (not the ones from styles).
 * A color or highlight the app cannot offer is read as null.
 */
export function readTextStyle(runProperties: Element | null | undefined): Required<TextStyle> {
  const bold = runProperties ? findWordChild(runProperties, 'b') : undefined;
  const color = (runProperties ? findWordChild(runProperties, 'color') : undefined)?.getAttributeNS(WORD_NS, 'val')?.toUpperCase();
  const highlight = (runProperties ? findWordChild(runProperties, 'highlight') : undefined)?.getAttributeNS(WORD_NS, 'val');
  return {
	bold: !!bold && !FALSE_VALUES.includes((bold.getAttributeNS(WORD_NS, 'val') ?? '').toLowerCase()),
	color: color && HEX_COLOR.test(color) ? color : null,
	highlight: HIGHLIGHT_COLORS.find((value) => value === highlight) ?? null,
  };
}

/**
 * Sets the bold, color and highlight of the style on the run properties (a copy of them when given), keeping the
 * other formatting. A false or null value removes that formatting. Returns null when no formatting is left.
 */
export function applyTextStyle(document: Document, runProperties: Element | null, style: TextStyle): Element | null {
  const properties = runProperties ?? createElement(document, 'w:rPr');
  const created = createRunProperties(document, style);
  for (const name of ['b', 'color', 'highlight']) {
	const replacement = created ? findWordChild(created, name) ?? null : null;
	setOrderedChild(properties, name, replacement, RUN_PROPERTY_ORDER);
  }
  return getChildElements(properties).length > 0 ? properties : null;
}

/**
 * Reads the alignment set on the paragraph, or null when it uses the style alignment or one the app cannot offer
 * (justified, distributed).
 */
export function readParagraphAlignment(paragraph: Element): ParagraphAlignment | null {
  const paragraphProperties = findWordChild(paragraph, 'pPr');
  const value = (paragraphProperties ? findWordChild(paragraphProperties, 'jc') : undefined)?.getAttributeNS(WORD_NS, 'val');
  return (value && ALIGNMENT_VALUES[value]) || null;
}

/**
 * Sets the alignment of an existing paragraph, keeping its other paragraph properties.
 */
export function setParagraphAlignment(document: Document, paragraph: Element, alignment: ParagraphAlignment): void {
  const created = createParagraphProperties(document, alignment);
  const justification = created ? findWordChild(created, 'jc') ?? null : null;
  let paragraphProperties = findWordChild(paragraph, 'pPr');
  if (!paragraphProperties) {
	paragraphProperties = createElement(document, 'w:pPr');
	paragraph.insertBefore(paragraphProperties, paragraph.firstChild);
  }
  setOrderedChild(paragraphProperties, 'jc', justification, PARAGRAPH_PROPERTY_ORDER);
}

/**
 * True when the paragraph is set to stay on the same page as the next one (w:keepNext set directly on it).
 * Notting uses it to link an image to the text right below or above it.
 */
export function hasParagraphKeepNext(paragraph: Element): boolean {
  const paragraphProperties = findWordChild(paragraph, 'pPr');
  const keepNext = paragraphProperties ? findWordChild(paragraphProperties, 'keepNext') : undefined;
  return !!keepNext && !FALSE_VALUES.includes((keepNext.getAttributeNS(WORD_NS, 'val') ?? '').toLowerCase());
}

/**
 * Sets or removes w:keepNext on a paragraph, keeping its other paragraph properties.
 */
export function setParagraphKeepNext(document: Document, paragraph: Element, keepNext: boolean): void {
  let paragraphProperties = findWordChild(paragraph, 'pPr');
  if (!paragraphProperties) {
	if (!keepNext) {
	  return;
	}
	paragraphProperties = createElement(document, 'w:pPr');
	paragraph.insertBefore(paragraphProperties, paragraph.firstChild);
  }
  const replacement = keepNext ? createElement(document, 'w:keepNext') : null;
  setOrderedChild(paragraphProperties, 'keepNext', replacement, PARAGRAPH_PROPERTY_ORDER);
}

/**
 * Returns the paragraph style id (w:pStyle), or null when the paragraph uses the default style.
 */
export function readParagraphStyleId(paragraph: Element): string | null {
  const paragraphProperties = findWordChild(paragraph, 'pPr');
  const styleId = (paragraphProperties ? findWordChild(paragraphProperties, 'pStyle') : undefined)?.getAttributeNS(WORD_NS, 'val');
  return styleId || null;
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

function findWordChild(parent: Element, localName: string): Element | undefined {
  return getChildElements(parent).find((child) => child.namespaceURI === WORD_NS && child.localName === localName);
}

/**
 * Replaces the Word child with the given local name (or removes it when the replacement is null), placing the new one
 * where the schema order expects it. Unknown children are skipped when looking for that place.
 */
function setOrderedChild(parent: Element, localName: string, replacement: Element | null, order: string[]): void {
  getChildElements(parent)
	.filter((child) => child.namespaceURI === WORD_NS && child.localName === localName)
	.forEach((child) => parent.removeChild(child));
  if (!replacement) {
	return;
  }
  const rank = order.indexOf(localName);
  const next = getChildElements(parent).find(
	(child) => child.namespaceURI === WORD_NS && order.indexOf(child.localName ?? '') > rank,
  );
  parent.insertBefore(replacement, next ?? null);
}
