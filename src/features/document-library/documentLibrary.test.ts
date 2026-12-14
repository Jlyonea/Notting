import {
  addLibraryDocument,
  deleteLibraryDocument,
  discardRecoveryCopy,
  listLibraryDocuments,
  readLibraryDocument,
  readRecoveryCopy,
  saveLibraryDocument,
  saveRecoveryCopy,
} from './documentLibrary';

jest.mock('expo-file-system', () => {
  const mockFiles = new Map<string, string | Uint8Array>();

  const toUri = (parts: unknown[]) =>
	parts.map((part) => (typeof part === 'string' ? part : (part as { uri: string }).uri)).join('/');

  class MockDirectory {
	uri: string;
	constructor(...parts: unknown[]) {
	  this.uri = toUri(parts);
	}
	create() {}
  }

  class MockFile {
	uri: string;
	constructor(...parts: unknown[]) {
	  this.uri = toUri(parts);
	}
	get exists() {
	  return mockFiles.has(this.uri);
	}
	create(options?: { overwrite?: boolean }) {
	  if (mockFiles.has(this.uri) && !options?.overwrite) {
		throw new Error('File already exists.');
	  }
	  mockFiles.set(this.uri, new Uint8Array());
	}
	async write(content: string | Uint8Array) {
	  mockFiles.set(this.uri, content);
	}
	async text() {
	  const content = mockFiles.get(this.uri);
	  return typeof content === 'string' ? content : '';
	}
	async bytes() {
	  const content = mockFiles.get(this.uri);
	  return content instanceof Uint8Array ? content : new Uint8Array();
	}
	async move(destination: MockFile) {
	  mockFiles.set(destination.uri, mockFiles.get(this.uri)!);
	  mockFiles.delete(this.uri);
	  this.uri = destination.uri;
	}
	delete() {
	  mockFiles.delete(this.uri);
	}
  }

  return { Directory: MockDirectory, File: MockFile, Paths: { document: 'file:///documents' }, mockFiles };
});

const { mockFiles } = jest.requireMock('expo-file-system') as { mockFiles: Map<string, string | Uint8Array> };
const LIBRARY_URI = 'file:///documents/notting-library';

describe('documentLibrary', () => {
  beforeEach(() => {
	mockFiles.clear();
  });

  it('should return an empty list when nothing was stored yet', async () => {
	expect(await listLibraryDocuments()).toEqual([]);
  });

  it('should store the file and list the document when a document is added', async () => {
	const data = new Uint8Array([1, 2, 3]);

	const document = await addLibraryDocument('Report.docx', data);

	expect(await listLibraryDocuments()).toEqual([document]);
	expect(await readLibraryDocument(document)).toEqual(data);
	expect(document.size).toBe(3);
  });

  it('should add a counter to the name when a document with the same name is added', async () => {
	await addLibraryDocument('Report.docx', new Uint8Array([1]));

	const second = await addLibraryDocument('Report.docx', new Uint8Array([2]));

	expect(second.name).toBe('Report (2).docx');
	expect(await listLibraryDocuments()).toHaveLength(2);
  });

  it('should overwrite the stored file and keep the same entry when a document is saved', async () => {
	const document = await addLibraryDocument('Report.docx', new Uint8Array([1]));
	const newData = new Uint8Array([9, 9]);

	const saved = await saveLibraryDocument(document, newData);

	expect(saved.id).toBe(document.id);
	expect(saved.size).toBe(2);
	expect(await readLibraryDocument(saved)).toEqual(newData);
	expect(await listLibraryDocuments()).toHaveLength(1);
  });

  it('should throw when saving a document that was deleted', async () => {
	const document = await addLibraryDocument('Report.docx', new Uint8Array([1]));
	await deleteLibraryDocument(document);

	await expect(saveLibraryDocument(document, new Uint8Array([2]))).rejects.toThrow('no longer in the document library');
  });

  it('should remove the entry and the stored file when a document is deleted', async () => {
	const document = await addLibraryDocument('Report.docx', new Uint8Array([1]));

	await deleteLibraryDocument(document);

	expect(await listLibraryDocuments()).toEqual([]);
	expect(mockFiles.has(`${LIBRARY_URI}/${document.fileName}`)).toBe(false);
  });

  it('should keep the corrupted index aside and start an empty list when the index is unreadable', async () => {
	mockFiles.set(`${LIBRARY_URI}/index.json`, '{ not json');

	expect(await listLibraryDocuments()).toEqual([]);
	const corruptedCopies = [...mockFiles.keys()].filter((uri) => uri.includes('index.corrupted-'));
	expect(corruptedCopies).toHaveLength(1);
  });

  it('should not leave temporary files when a document is added', async () => {
	await addLibraryDocument('Report.docx', new Uint8Array([1]));

	expect([...mockFiles.keys()].some((uri) => uri.endsWith('.tmp'))).toBe(false);
  });

  describe('recovery copy', () => {
	it('should store the copy and keep the saved version when a recovery copy is written', async () => {
	  const original = new Uint8Array([1]);
	  const document = await addLibraryDocument('Report.docx', original);

	  const updated = await saveRecoveryCopy(document, new Uint8Array([1, 2]), 5000);

	  expect(updated.recovery).toEqual({ fileName: `${document.id}-recovery.docx`, createdAt: 5000, size: 2 });
	  expect(await readRecoveryCopy(updated)).toEqual(new Uint8Array([1, 2]));
	  expect(await readLibraryDocument(updated)).toEqual(original);
	  expect(updated.updatedAt).toBe(document.updatedAt);
	});

	it('should keep only the most recent copy when a recovery copy is written twice', async () => {
	  const document = await addLibraryDocument('Report.docx', new Uint8Array([1]));
	  await saveRecoveryCopy(document, new Uint8Array([2]), 5000);

	  const updated = await saveRecoveryCopy(document, new Uint8Array([3]), 6000);

	  expect(updated.recovery?.createdAt).toBe(6000);
	  expect(await readRecoveryCopy(updated)).toEqual(new Uint8Array([3]));
	  expect([...mockFiles.keys()].filter((uri) => uri.includes('-recovery'))).toHaveLength(1);
	});

	it('should keep the recovery copy when the saved version is overwritten', async () => {
	  const document = await addLibraryDocument('Report.docx', new Uint8Array([1]));
	  await saveRecoveryCopy(document, new Uint8Array([2]), 5000);

	  const saved = await saveLibraryDocument(document, new Uint8Array([3]));

	  expect(saved.recovery?.createdAt).toBe(5000);
	});

	it('should delete the copy file and keep the saved version when the copy is discarded', async () => {
	  const document = await addLibraryDocument('Report.docx', new Uint8Array([1]));
	  await saveRecoveryCopy(document, new Uint8Array([2]), 5000);

	  const updated = await discardRecoveryCopy(document);

	  expect(updated?.recovery).toBeUndefined();
	  expect((await listLibraryDocuments())[0].recovery).toBeUndefined();
	  expect(mockFiles.has(`${LIBRARY_URI}/${document.id}-recovery.docx`)).toBe(false);
	  expect(await readLibraryDocument(document)).toEqual(new Uint8Array([1]));
	});

	it('should return null when discarding the copy of a document that was deleted', async () => {
	  const document = await addLibraryDocument('Report.docx', new Uint8Array([1]));
	  await deleteLibraryDocument(document);

	  expect(await discardRecoveryCopy(document)).toBeNull();
	});

	it('should throw when reading the copy of a document without a copy', async () => {
	  const document = await addLibraryDocument('Report.docx', new Uint8Array([1]));

	  await expect(readRecoveryCopy(document)).rejects.toThrow('no longer exists');
	});

	it('should delete the copy file too when a document with a copy is deleted', async () => {
	  const document = await addLibraryDocument('Report.docx', new Uint8Array([1]));
	  await saveRecoveryCopy(document, new Uint8Array([2]), 5000);

	  await deleteLibraryDocument(document);

	  expect(mockFiles.size).toBe(1);
	  expect(mockFiles.has(`${LIBRARY_URI}/index.json`)).toBe(true);
	});
  });
});
