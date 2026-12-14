import { WORD_NS, XML_NS } from './namespaces';
import { createTextParagraph } from './textParagraph';
import { findElements, parseXml } from './xml';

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
});
