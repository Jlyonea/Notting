import { DOMParser, XMLSerializer } from '@xmldom/xmldom';
import type { Document, Element, Node } from '@xmldom/xmldom';

import { DRAWING_NS, PICTURE_NS, RELATIONSHIPS_NS, WORD_DRAWING_NS, WORD_NS, XML_NS } from './namespaces';

const ELEMENT_NODE = 1;
const XML_DECLARATION = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';

const PREFIX_NAMESPACES: Record<string, string> = {
  w: WORD_NS,
  r: RELATIONSHIPS_NS,
  wp: WORD_DRAWING_NS,
  a: DRAWING_NS,
  pic: PICTURE_NS,
  xml: XML_NS,
};

export function parseXml(xml: string): Document {
  return new DOMParser().parseFromString(xml, 'text/xml');
}

export function serializeXml(document: Document): string {
  const xml = new XMLSerializer().serializeToString(document);
  return xml.startsWith('<?xml') ? xml : `${XML_DECLARATION}\r\n${xml}`;
}

export function isElement(node: Node | null | undefined): node is Element {
  return !!node && node.nodeType === ELEMENT_NODE;
}

export function getChildElements(parent: Element): Element[] {
  const result: Element[] = [];
  for (let i = 0; i < parent.childNodes.length; i++) {
	const node = parent.childNodes.item(i);
	if (isElement(node)) {
	  result.push(node);
	}
  }
  return result;
}

export function findElements(root: Document | Element, namespace: string, localName: string): Element[] {
  const list = root.getElementsByTagNameNS(namespace, localName);
  const result: Element[] = [];
  for (let i = 0; i < list.length; i++) {
	const element = list.item(i);
	if (element) {
	  result.push(element);
	}
  }
  return result;
}

export function findFirstElement(root: Document | Element, namespace: string, localName: string): Element | null {
  return root.getElementsByTagNameNS(namespace, localName).item(0) ?? null;
}

/**
 * Creates an element using a known prefix (w, r, wp, a, pic, xml) for the element and its attributes.
 */
export function createElement(
  document: Document,
  qualifiedName: string,
  attributes: Record<string, string> = {},
  children: Element[] = [],
): Element {
  const element = document.createElementNS(resolveNamespace(qualifiedName), qualifiedName);
  for (const [name, value] of Object.entries(attributes)) {
	if (name.includes(':')) {
	  element.setAttributeNS(resolveNamespace(name), name, value);
	} else {
	  element.setAttribute(name, value);
	}
  }
  children.forEach((child) => element.appendChild(child));
  return element;
}

function resolveNamespace(qualifiedName: string): string {
  const separatorIndex = qualifiedName.indexOf(':');
  const namespace = separatorIndex > 0 ? PREFIX_NAMESPACES[qualifiedName.slice(0, separatorIndex)] : undefined;
  if (!namespace) {
	throw new Error(`Unknown XML prefix in "${qualifiedName}".`);
  }
  return namespace;
}
