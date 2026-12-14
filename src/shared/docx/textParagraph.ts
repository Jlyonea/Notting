import type { Document, Element } from '@xmldom/xmldom';

import { createElement } from './xml';

const INVALID_XML_CHARACTERS = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g;

/**
 * Creates a plain paragraph (default style) with one line per text line, separated by line breaks.
 */
export function createTextParagraph(document: Document, text: string): Element {
  const lines = text.replace(INVALID_XML_CHARACTERS, '').replace(/\r\n?/g, '\n').split('\n');
  const runChildren: Element[] = [];

  lines.forEach((line, index) => {
	if (index > 0) {
	  runChildren.push(createElement(document, 'w:br'));
	}
	const textElement = createElement(document, 'w:t', { 'xml:space': 'preserve' });
	textElement.appendChild(document.createTextNode(line));
	runChildren.push(textElement);
  });

  return createElement(document, 'w:p', {}, [createElement(document, 'w:r', {}, runChildren)]);
}
