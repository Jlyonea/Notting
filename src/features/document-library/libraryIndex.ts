/**
 * Copy with unsaved changes, written automatically when the app leaves the screen.
 */
export interface RecoveryCopy {
  fileName: string;
  createdAt: number;
  size: number;
}

export interface LibraryDocument {
  id: string;
  name: string;
  fileName: string;
  createdAt: number;
  updatedAt: number;
  size: number;
  recovery?: RecoveryCopy;
}

interface LibraryIndexFile {
  version: number;
  documents: LibraryDocument[];
}

const INDEX_VERSION = 1;
const DOCX_EXTENSION = '.docx';
const STORED_FILE_NAME_PATTERN = /^[a-z0-9-]+\.docx$/;
const ID_RANDOM_RANGE = 36 ** 6;

export function sortByMostRecent(documents: LibraryDocument[]): LibraryDocument[] {
  return [...documents].sort((first, second) => second.updatedAt - first.updatedAt);
}

export function findDocumentByName(documents: LibraryDocument[], name: string): LibraryDocument | undefined {
  const normalizedName = normalizeName(name);
  return documents.find((document) => normalizeName(document.name) === normalizedName);
}

/**
 * Returns the name itself when it is free, otherwise adds a counter: "Report.docx" -> "Report (2).docx".
 */
export function createUniqueName(name: string, existingNames: string[]): string {
  const takenNames = new Set(existingNames.map(normalizeName));
  const trimmedName = name.trim();
  if (!takenNames.has(normalizeName(trimmedName))) {
	return trimmedName;
  }

  const hasExtension = trimmedName.toLowerCase().endsWith(DOCX_EXTENSION);
  const baseName = hasExtension ? trimmedName.slice(0, -DOCX_EXTENSION.length) : trimmedName;
  const extension = hasExtension ? trimmedName.slice(-DOCX_EXTENSION.length) : '';

  let counter = 2;
  while (takenNames.has(normalizeName(`${baseName} (${counter})${extension}`))) {
	counter++;
  }
  return `${baseName} (${counter})${extension}`;
}

export function upsertDocument(documents: LibraryDocument[], document: LibraryDocument): LibraryDocument[] {
  const index = documents.findIndex((current) => current.id === document.id);
  if (index < 0) {
	return [...documents, document];
  }
  const result = [...documents];
  result[index] = document;
  return result;
}

export function removeDocument(documents: LibraryDocument[], id: string): LibraryDocument[] {
  return documents.filter((document) => document.id !== id);
}

export function createRecoveryFileName(id: string): string {
  return `${id}-recovery${DOCX_EXTENSION}`;
}

export function withRecovery(document: LibraryDocument, recovery: RecoveryCopy): LibraryDocument {
  return { ...document, recovery };
}

export function withoutRecovery(document: LibraryDocument): LibraryDocument {
  const { recovery: _recovery, ...rest } = document;
  return rest;
}

export function countDocumentsWithRecovery(documents: LibraryDocument[]): number {
  return documents.filter((document) => document.recovery !== undefined).length;
}

export function createDocumentId(
  existingIds: string[],
  now: number = Date.now(),
  random: () => number = Math.random,
): string {
  const takenIds = new Set(existingIds);
  let id: string;
  do {
	const suffix = Math.floor(random() * ID_RANDOM_RANGE)
	  .toString(36)
	  .padStart(6, '0');
	id = `${now.toString(36)}-${suffix}`;
  } while (takenIds.has(id));
  return id;
}

export function serializeLibraryIndex(documents: LibraryDocument[]): string {
  const indexFile: LibraryIndexFile = { version: INDEX_VERSION, documents };
  return JSON.stringify(indexFile, null, 2);
}

export function parseLibraryIndex(json: string): LibraryDocument[] {
  const parsed: unknown = JSON.parse(json);
  if (!isLibraryIndexFile(parsed)) {
	throw new Error('The document library index has an invalid format.');
  }
  return parsed.documents;
}

function normalizeName(name: string): string {
  return name.trim().toLowerCase();
}

function isLibraryIndexFile(value: unknown): value is LibraryIndexFile {
  if (typeof value !== 'object' || value === null) {
	return false;
  }
  const candidate = value as Record<string, unknown>;
  return (
	candidate.version === INDEX_VERSION &&
	Array.isArray(candidate.documents) &&
	candidate.documents.every(isLibraryDocument)
  );
}

function isLibraryDocument(value: unknown): value is LibraryDocument {
  if (typeof value !== 'object' || value === null) {
	return false;
  }
  const candidate = value as Record<string, unknown>;
  return (
	typeof candidate.id === 'string' &&
	typeof candidate.name === 'string' &&
	typeof candidate.fileName === 'string' &&
	STORED_FILE_NAME_PATTERN.test(candidate.fileName) &&
	typeof candidate.createdAt === 'number' &&
	typeof candidate.updatedAt === 'number' &&
	typeof candidate.size === 'number' &&
	(candidate.recovery === undefined || isRecoveryCopy(candidate.recovery))
  );
}

function isRecoveryCopy(value: unknown): value is RecoveryCopy {
  if (typeof value !== 'object' || value === null) {
	return false;
  }
  const candidate = value as Record<string, unknown>;
  return (
	typeof candidate.fileName === 'string' &&
	STORED_FILE_NAME_PATTERN.test(candidate.fileName) &&
	typeof candidate.createdAt === 'number' &&
	typeof candidate.size === 'number'
  );
}
