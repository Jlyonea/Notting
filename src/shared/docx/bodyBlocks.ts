import type { Document, Element } from '@xmldom/xmldom';

import { getBody } from './docxPackage';
import { WORD_NS } from './namespaces';
import { getChildElements } from './xml';

const BLOCK_ELEMENT_NAMES = ['p', 'tbl', 'sdt'];

/**
 * Returns the top-level body blocks (paragraphs, tables and content controls) where content can be inserted.
 * The block index is shared between the preview markers and the insertion logic.
 */
export function getBodyBlocks(document: Document): Element[] {
  return getChildElements(getBody(document)).filter(
	(element) => element.namespaceURI === WORD_NS && BLOCK_ELEMENT_NAMES.includes(element.localName ?? ''),
  );
}
