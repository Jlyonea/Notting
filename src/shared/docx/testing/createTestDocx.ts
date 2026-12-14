import JSZip from 'jszip';

import {
  CONTENT_TYPES_NS,
  OFFICE_DOCUMENT_RELATIONSHIP_TYPE,
  PACKAGE_RELATIONSHIPS_NS,
  RELATIONSHIPS_NS,
  WORD_DRAWING_NS,
  WORD_NS,
} from '../namespaces';

export const TEST_SECTION_PROPERTIES =
  '<w:sectPr><w:pgSz w:w="12240" w:h="15840"/><w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440"/></w:sectPr>';

export const TEST_PNG_BYTES = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

export interface TestDocxOptions {
  documentPath?: string;
  extraFiles?: Record<string, string>;
}

export function paragraphXml(text: string): string {
  return `<w:p><w:r><w:t>${text}</w:t></w:r></w:p>`;
}

export async function createTestDocx(bodyXml: string, options: TestDocxOptions = {}): Promise<Uint8Array> {
  const documentPath = options.documentPath ?? 'word/document.xml';
  const zip = new JSZip();

  zip.file(
	'[Content_Types].xml',
	`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="${CONTENT_TYPES_NS}">` +
	  '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
	  '<Default Extension="xml" ContentType="application/xml"/>' +
	  `<Override PartName="/${documentPath}" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>` +
	  '</Types>',
  );
  zip.file(
	'_rels/.rels',
	`<Relationships xmlns="${PACKAGE_RELATIONSHIPS_NS}">` +
	  `<Relationship Id="rId1" Type="${OFFICE_DOCUMENT_RELATIONSHIP_TYPE}" Target="/${documentPath}"/>` +
	  '</Relationships>',
  );
  zip.file(
	documentPath,
	`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
	  `<w:document xmlns:w="${WORD_NS}" xmlns:r="${RELATIONSHIPS_NS}" xmlns:wp="${WORD_DRAWING_NS}">` +
	  `<w:body>${bodyXml}</w:body></w:document>`,
  );
  zip.file(
	documentPath.replace(/([^/]+)$/, '_rels/$1.rels'),
	`<Relationships xmlns="${PACKAGE_RELATIONSHIPS_NS}">` +
	  '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>' +
	  '</Relationships>',
  );

  for (const [path, content] of Object.entries(options.extraFiles ?? {})) {
	zip.file(path, content);
  }

  return zip.generateAsync({ type: 'uint8array' });
}
