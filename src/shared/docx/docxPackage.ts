import JSZip from 'jszip';
import type { Document, Element } from '@xmldom/xmldom';

import { OFFICE_DOCUMENT_RELATIONSHIP_TYPE, PACKAGE_RELATIONSHIPS_NS, WORD_NS } from './namespaces';
import { findElements, findFirstElement, parseXml, serializeXml } from './xml';

const DEFAULT_DOCUMENT_PATH = 'word/document.xml';
const PACKAGE_RELATIONSHIPS_PATH = '_rels/.rels';
const INVALID_DOCX_MESSAGE = 'The file is not a valid Word document (.docx).';

export interface DocxPackage {
  zip: JSZip;
  documentPath: string;
  document: Document;
}

export async function loadDocxPackage(data: Uint8Array): Promise<DocxPackage> {
  let zip: JSZip;
  try {
	zip = await JSZip.loadAsync(data);
  } catch {
	throw new Error(INVALID_DOCX_MESSAGE);
  }

  const documentPath = await resolveDocumentPath(zip);
  const document = await readXmlPart(zip, documentPath);
  if (!document) {
	throw new Error(INVALID_DOCX_MESSAGE);
  }
  getBody(document);

  return { zip, documentPath, document };
}

export async function readXmlPart(zip: JSZip, path: string): Promise<Document | null> {
  const file = zip.file(path);
  if (!file) {
	return null;
  }
  return parseXml(await file.async('string'));
}

export function writeXmlPart(zip: JSZip, path: string, document: Document): void {
  zip.file(path, serializeXml(document));
}

export function getPartDirectory(partPath: string): string {
  const separatorIndex = partPath.lastIndexOf('/');
  return separatorIndex >= 0 ? partPath.slice(0, separatorIndex + 1) : '';
}

export function getRelationshipsPath(partPath: string): string {
  const directory = getPartDirectory(partPath);
  const fileName = partPath.slice(directory.length);
  return `${directory}_rels/${fileName}.rels`;
}

export function getBody(document: Document): Element {
  const body = findFirstElement(document, WORD_NS, 'body');
  if (!body) {
	throw new Error('The Word document has no body.');
  }
  return body;
}

export async function saveDocxPackage(docxPackage: DocxPackage): Promise<Uint8Array> {
  writeXmlPart(docxPackage.zip, docxPackage.documentPath, docxPackage.document);
  return docxPackage.zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' });
}

export async function saveDocxPackageAsBase64(docxPackage: DocxPackage): Promise<string> {
  writeXmlPart(docxPackage.zip, docxPackage.documentPath, docxPackage.document);
  return docxPackage.zip.generateAsync({ type: 'base64', compression: 'DEFLATE' });
}

async function resolveDocumentPath(zip: JSZip): Promise<string> {
  const relationships = await readXmlPart(zip, PACKAGE_RELATIONSHIPS_PATH);
  const officeDocument = relationships
	? findElements(relationships, PACKAGE_RELATIONSHIPS_NS, 'Relationship').find(
		(relationship) => relationship.getAttribute('Type') === OFFICE_DOCUMENT_RELATIONSHIP_TYPE,
	  )
	: undefined;
  const target = officeDocument?.getAttribute('Target');
  return target ? target.replace(/^\//, '') : DEFAULT_DOCUMENT_PATH;
}
