import { Directory, File, Paths } from 'expo-file-system';

import type { LibraryDocument } from './libraryIndex';
import {
  createDocumentId,
  createRecoveryFileName,
  createUniqueName,
  parseLibraryIndex,
  removeDocument,
  serializeLibraryIndex,
  sortByMostRecent,
  upsertDocument,
  withoutRecovery,
  withRecovery,
} from './libraryIndex';

const LIBRARY_DIRECTORY_NAME = 'notting-library';
const INDEX_FILE_NAME = 'index.json';

let pendingOperation: Promise<unknown> = Promise.resolve();

/**
 * Runs library operations one at a time, so the automatic recovery write never races with another index update.
 */
function enqueue<T>(operation: () => Promise<T>): Promise<T> {
  const result = pendingOperation.then(operation, operation);
  pendingOperation = result.catch(() => undefined);
  return result;
}

/**
 * Lists the documents stored in the app, most recently updated first.
 */
export function listLibraryDocuments(): Promise<LibraryDocument[]> {
  return enqueue(async () => sortByMostRecent(await readIndex(getLibraryDirectory())));
}

/**
 * Stores a new document in the app. A counter is added to the name when it is already used.
 */
export function addLibraryDocument(name: string, data: Uint8Array): Promise<LibraryDocument> {
  return enqueue(async () => {
	const directory = getLibraryDirectory();
	const documents = await readIndex(directory);
	const now = Date.now();
	const id = createDocumentId(
	  documents.map((document) => document.id),
	  now,
	);
	const document: LibraryDocument = {
	  id,
	  name: createUniqueName(
		name,
		documents.map((current) => current.name),
	  ),
	  fileName: `${id}.docx`,
	  createdAt: now,
	  updatedAt: now,
	  size: data.length,
	};

	await writeFileAtomically(directory, document.fileName, data);
	await writeIndex(directory, upsertDocument(documents, document));
	return document;
  });
}

export function readLibraryDocument(document: LibraryDocument): Promise<Uint8Array> {
  return enqueue(() => readStoredFile(document.fileName, `The stored file of "${document.name}" was not found.`));
}

/**
 * Overwrites the stored copy of the document and updates its date and size. The recovery copy is kept.
 */
export function saveLibraryDocument(document: LibraryDocument, data: Uint8Array): Promise<LibraryDocument> {
  return enqueue(async () => {
	const directory = getLibraryDirectory();
	const documents = await readIndex(directory);
	const current = findCurrent(documents, document);

	const updated: LibraryDocument = { ...current, updatedAt: Date.now(), size: data.length };
	await writeFileAtomically(directory, current.fileName, data);
	await writeIndex(directory, upsertDocument(documents, updated));
	return updated;
  });
}

/**
 * Writes the recovery copy of the document, replacing the previous one (only the most recent is kept).
 */
export function saveRecoveryCopy(
  document: LibraryDocument,
  data: Uint8Array,
  createdAt: number = Date.now(),
): Promise<LibraryDocument> {
  return enqueue(async () => {
	const directory = getLibraryDirectory();
	const documents = await readIndex(directory);
	const current = findCurrent(documents, document);

	const recovery = { fileName: createRecoveryFileName(current.id), createdAt, size: data.length };
	const updated = withRecovery(current, recovery);
	await writeFileAtomically(directory, recovery.fileName, data);
	await writeIndex(directory, upsertDocument(documents, updated));
	return updated;
  });
}

export function readRecoveryCopy(document: LibraryDocument): Promise<Uint8Array> {
  return enqueue(async () => {
	const current = findCurrent(await readIndex(getLibraryDirectory()), document);
	if (!current.recovery) {
	  throw new Error(`The unsaved copy of "${document.name}" no longer exists.`);
	}
	return readStoredFile(current.recovery.fileName, `The unsaved copy of "${document.name}" was not found.`);
  });
}

/**
 * Deletes the recovery copy and keeps the saved document. Does nothing when there is no copy.
 */
export function discardRecoveryCopy(document: LibraryDocument): Promise<LibraryDocument | null> {
  return enqueue(async () => {
	const directory = getLibraryDirectory();
	const documents = await readIndex(directory);
	const current = documents.find((item) => item.id === document.id);
	if (!current) {
	  return null;
	}
	if (!current.recovery) {
	  return current;
	}

	deleteStoredFile(directory, current.recovery.fileName);
	const updated = withoutRecovery(current);
	await writeIndex(directory, upsertDocument(documents, updated));
	return updated;
  });
}

export function deleteLibraryDocument(document: LibraryDocument): Promise<void> {
  return enqueue(async () => {
	const directory = getLibraryDirectory();
	const documents = await readIndex(directory);
	const current = documents.find((item) => item.id === document.id);
	if (current) {
	  deleteStoredFile(directory, current.fileName);
	  if (current.recovery) {
		deleteStoredFile(directory, current.recovery.fileName);
	  }
	}
	await writeIndex(directory, removeDocument(documents, document.id));
  });
}

function findCurrent(documents: LibraryDocument[], document: LibraryDocument): LibraryDocument {
  const current = documents.find((item) => item.id === document.id);
  if (!current) {
	throw new Error(`"${document.name}" is no longer in the document library.`);
  }
  return current;
}

async function readStoredFile(fileName: string, notFoundMessage: string): Promise<Uint8Array> {
  const file = new File(getLibraryDirectory(), fileName);
  if (!file.exists) {
	throw new Error(notFoundMessage);
  }
  return file.bytes();
}

function deleteStoredFile(directory: Directory, fileName: string): void {
  const file = new File(directory, fileName);
  if (file.exists) {
	file.delete();
  }
}

function getLibraryDirectory(): Directory {
  const directory = new Directory(Paths.document, LIBRARY_DIRECTORY_NAME);
  directory.create({ idempotent: true, intermediates: true });
  return directory;
}

async function readIndex(directory: Directory): Promise<LibraryDocument[]> {
  const indexFile = new File(directory, INDEX_FILE_NAME);
  if (!indexFile.exists) {
	return [];
  }

  const content = await indexFile.text();
  try {
	return parseLibraryIndex(content);
  } catch {
	// Keeps the unreadable index for troubleshooting and starts a new empty one.
	await indexFile.move(new File(directory, `index.corrupted-${Date.now()}.json`), { overwrite: true });
	return [];
  }
}

async function writeIndex(directory: Directory, documents: LibraryDocument[]): Promise<void> {
  await writeFileAtomically(directory, INDEX_FILE_NAME, serializeLibraryIndex(documents));
}

/**
 * Writes to a temporary file first, so an interrupted write never corrupts the existing file.
 */
async function writeFileAtomically(directory: Directory, fileName: string, content: string | Uint8Array): Promise<void> {
  const tempFile = new File(directory, `${fileName}.tmp`);
  tempFile.create({ overwrite: true });
  await tempFile.write(content);
  await tempFile.move(new File(directory, fileName), { overwrite: true });
}
