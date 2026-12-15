import { WORD_NS, XML_NS } from './namespaces';
import type { ParagraphAlignment } from './textParagraph';
import {
  applyTextStyle,
  createParagraphProperties,
  createRunProperties,
  createTextParagraph,
  readTextStyle,
} from './textParagraph';
import { findElements, getChildElements, parseXml } from './xml';

function createDocument() {
  return parseXml(`<w:document xmlns:w="${WORD_NS}"><w:body/></w:document>`);
}

describe('createTextParagraph', () => {
  it('should create one text element per line separated by breaks when the text has multiple lines', () => {
	const paragraph = createTextParagraph(createDocument(), 'Line 1\r\nLine 2\nLine 3');

	const texts = findElements(paragraph, WORD_NS, 't');
	expect(texts.map((text) => text.textContent)).toEqual(['Line 1', 'Line 2', 'Line 3']);
	expect(findElements(paragraph, WORD_NS, 'br')).toHaveLength(2);
  });

  it('should preserve spaces when the text has leading or trailing spaces', () => {
	const paragraph = createTextParagraph(createDocument(), '  note  ');

	const text = findElements(paragraph, WORD_NS, 't')[0];
	expect(text.getAttributeNS(XML_NS, 'space')).toBe('preserve');
	expect(text.textContent).toBe('  note  ');
  });

  it('should remove invalid XML characters when the text contains control characters', () => {
	const paragraph = createTextParagraph(createDocument(), 'a\u0001b\u0008c');

	expect(findElements(paragraph, WORD_NS, 't')[0].textContent).toBe('abc');
  });

  it('should create tab elements when the text has tab characters', () => {
    const paragraph = createTextParagraph(createDocument(), 'a\tb');

    const run = findElements(paragraph, WORD_NS, 'r')[0];
    expect(getChildElements(run).map((child) => child.localName)).toEqual(['t', 'tab', 't']);
  });

  it('should not add run properties when no style is given', () => {
	const paragraph = createTextParagraph(createDocument(), 'plain', { bold: false, color: null, highlight: null });

	expect(findElements(paragraph, WORD_NS, 'rPr')).toHaveLength(0);
  });

  it('should add bold, color and highlight in schema order when the style has all of them', () => {
	const paragraph = createTextParagraph(createDocument(), 'styled', { bold: true, color: '#c62828', highlight: 'yellow' });

	const runProperties = findElements(paragraph, WORD_NS, 'rPr')[0];
	const children = getChildElements(runProperties);
	expect(children.map((child) => child.localName)).toEqual(['b', 'color', 'highlight']);
	expect(children[1].getAttributeNS(WORD_NS, 'val')).toBe('C62828');
	expect(children[2].getAttributeNS(WORD_NS, 'val')).toBe('yellow');
	expect(getChildElements(findElements(paragraph, WORD_NS, 'r')[0])[0].localName).toBe('rPr');
  });

  it('should throw when the color is not a hex color', () => {
	expect(() => createRunProperties(createDocument(), { color: 'red' })).toThrow('Invalid text color');
  });

  it('should not add paragraph properties when no alignment is given', () => {
	const paragraph = createTextParagraph(createDocument(), 'plain');

	expect(findElements(paragraph, WORD_NS, 'pPr')).toHaveLength(0);
  });

  it('should add the alignment as the first child when an alignment is given', () => {
	const paragraph = createTextParagraph(createDocument(), 'centered', undefined, 'center');

	const children = getChildElements(paragraph);
	expect(children.map((child) => child.localName)).toEqual(['pPr', 'r']);
	expect(findElements(paragraph, WORD_NS, 'jc')[0].getAttributeNS(WORD_NS, 'val')).toBe('center');
  });

  it('should throw when the alignment is not supported', () => {
	expect(() => createParagraphProperties(createDocument(), 'both' as ParagraphAlignment)).toThrow(
	  'Invalid paragraph alignment',
	);
  });
});

describe('applyTextStyle', () => {
  it('should return null when the style removes the only formatting', () => {
	const document = createDocument();
	const runProperties = createRunProperties(document, { bold: true });

	expect(applyTextStyle(document, runProperties, { bold: false, color: null, highlight: null })).toBeNull();
  });

  it('should create the run properties when there were none and read back the same style', () => {
	const document = createDocument();
	const style = { bold: true, color: 'C62828', highlight: 'cyan' as const };

	expect(readTextStyle(applyTextStyle(document, null, style))).toEqual(style);
  });
});
