import { Directory, File, Paths } from 'expo-file-system';

import type { DocumentVersion, LibraryDocument } from './libraryIndex';
import {
  addVersion,
  createDocumentId,
  createRecoveryFileName,
  createThumbnailFileName,
  createUniqueName,
  createVersionFileName,
  parseLibraryIndex,
  removeDocument,
  serializeLibraryIndex,
  sortForLibrary,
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
 * Lists the documents stored in the app: favorites first, then the most recently updated.
 */
export function listLibraryDocuments(): Promise<LibraryDocument[]> {
  return enqueue(async () => sortForLibrary(await readIndex(getLibraryDirectory())));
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
 * Overwrites the stored copy of the document and updates its date and size. The replaced content is kept as a
 * previous version (up to the version limit). The recovery copy is kept.
 */
export function saveLibraryDocument(document: LibraryDocument, data: Uint8Array): Promise<LibraryDocument> {
  return enqueue(async () => {
	const directory = getLibraryDirectory();
	const documents = await readIndex(directory);
	const current = findCurrent(documents, document);

	let versions = current.versions ?? [];
	const currentFile = new File(directory, current.fileName);
	if (currentFile.exists) {
	  const version: DocumentVersion = {
		fileName: createVersionFileName(current.id, current.updatedAt),
		savedAt: current.updatedAt,
		size: current.size,
	  };
	  await writeFileAtomically(directory, version.fileName, await currentFile.bytes());
	  const { kept, removed } = addVersion(versions, version);
	  removed.forEach((item) => deleteStoredFile(directory, item.fileName));
	  versions = kept;
	}

	const updated: LibraryDocument = { ...current, updatedAt: Date.now(), size: data.length, versions };
	await writeFileAtomically(directory, current.fileName, data);
	await writeIndex(directory, upsertDocument(documents, updated));
	return updated;
  });
}

export function readDocumentVersion(document: LibraryDocument, version: DocumentVersion): Promise<Uint8Array> {
  return enqueue(async () => {
	const current = findCurrent(await readIndex(getLibraryDirectory()), document);
	if (!current.versions?.some((item) => item.fileName === version.fileName)) {
	  throw new Error(`This version of "${document.name}" no longer exists.`);
	}
	return readStoredFile(version.fileName, `This version of "${document.name}" was not found.`);
  });
}

export function setDocumentPinned(document: LibraryDocument, pinned: boolean): Promise<LibraryDocument> {
  return enqueue(async () => {
	const directory = getLibraryDirectory();
	const documents = await readIndex(directory);
	const updated: LibraryDocument = { ...findCurrent(documents, document), pinned };
	await writeIndex(directory, upsertDocument(documents, updated));
	return updated;
  });
}

/**
 * Stores the image file (for example a temporary capture) as the document thumbnail, replacing the previous one.
 * A new file name is used each time so the image cache never shows the old picture.
 */
export function saveDocumentThumbnail(document: LibraryDocument, imageUri: string): Promise<LibraryDocument> {
  return enqueue(async () => {
	const directory = getLibraryDirectory();
	const documents = await readIndex(directory);
	const current = findCurrent(documents, document);

	const thumbnail = createThumbnailFileName(current.id);
	await writeFileAtomically(directory, thumbnail, await new File(imageUri).bytes());
	if (current.thumbnail && current.thumbnail !== thumbnail) {
	  deleteStoredFile(directory, current.thumbnail);
	}
	const updated: LibraryDocument = { ...current, thumbnail };
	await writeIndex(directory, upsertDocument(documents, updated));
	return updated;
  });
}

/**
 * Returns the URI of a file stored in the library (for example the thumbnail), to show it in an Image.
 */
export function getStoredFileUri(fileName: string): string {
  return new File(new Directory(Paths.document, LIBRARY_DIRECTORY_NAME), fileName).uri;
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
	  current.versions?.forEach((version) => deleteStoredFile(directory, version.fileName));
	  if (current.thumbnail) {
		deleteStoredFile(directory, current.thumbnail);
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
