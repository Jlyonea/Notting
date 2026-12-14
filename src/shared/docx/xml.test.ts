import { RELATIONSHIPS_NS, WORD_NS } from './namespaces';
import { createElement, getChildElements, parseXml, serializeXml } from './xml';

describe('xml', () => {
  it('should add the XML declaration when serializing a document without it', () => {
	const document = parseXml(`<w:document xmlns:w="${WORD_NS}"/>`);

	const xml = serializeXml(document);

	expect(xml.startsWith('<?xml version="1.0" encoding="UTF-8" standalone="yes"?>')).toBe(true);
  });

  it('should set the attribute namespace when the attribute has a known prefix', () => {
	const document = parseXml(`<w:document xmlns:w="${WORD_NS}"/>`);

	const element = createElement(document, 'w:p', { 'r:embed': 'rId1', plain: 'value' });

	expect(element.namespaceURI).toBe(WORD_NS);
	expect(element.getAttributeNS(RELATIONSHIPS_NS, 'embed')).toBe('rId1');
	expect(element.getAttribute('plain')).toBe('value');
  });

  it('should throw when the element prefix is unknown', () => {
	const document = parseXml(`<w:document xmlns:w="${WORD_NS}"/>`);

	expect(() => createElement(document, 'x:unknown')).toThrow('Unknown XML prefix');
  });

  it('should ignore text nodes when listing child elements', () => {
	const document = parseXml(`<w:body xmlns:w="${WORD_NS}">text<w:p/> <w:tbl/></w:body>`);

	const children = getChildElements(document.documentElement!);

	expect(children.map((child) => child.localName)).toEqual(['p', 'tbl']);
  });
});
