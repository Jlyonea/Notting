import {
  addLibraryDocument,
  deleteLibraryDocument,
  discardRecoveryCopy,
  listLibraryDocuments,
  readDocumentVersion,
  readLibraryDocument,
  readRecoveryCopy,
  saveDocumentThumbnail,
  saveLibraryDocument,
  saveRecoveryCopy,
  setDocumentPinned,
} from './documentLibrary';
import { MAX_DOCUMENT_VERSIONS } from './libraryIndex';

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

  describe('versions', () => {
	it('should keep the replaced content as a version when a document is saved', async () => {
	  const document = await addLibraryDocument('Report.docx', new Uint8Array([1]));

	  const saved = await saveLibraryDocument(document, new Uint8Array([2, 2]));

	  expect(saved.versions).toHaveLength(1);
	  expect(saved.versions?.[0].savedAt).toBe(document.updatedAt);
	  expect(saved.versions?.[0].size).toBe(1);
	  expect(await readDocumentVersion(saved, saved.versions![0])).toEqual(new Uint8Array([1]));
	});

	it('should keep only the newest versions and delete the older files when the limit is reached', async () => {
	  const nowSpy = jest.spyOn(Date, 'now');
	  let now = 1000;
	  nowSpy.mockImplementation(() => now++);
	  let document = await addLibraryDocument('Report.docx', new Uint8Array([0]));
	  for (let i = 1; i <= MAX_DOCUMENT_VERSIONS + 2; i++) {
		document = await saveLibraryDocument(document, new Uint8Array([i]));
	  }
	  nowSpy.mockRestore();

	  expect(document.versions).toHaveLength(MAX_DOCUMENT_VERSIONS);
	  const versionFiles = [...mockFiles.keys()].filter((uri) => /-v[a-z0-9]+\.docx$/.test(uri));
	  expect(versionFiles).toHaveLength(MAX_DOCUMENT_VERSIONS);
	  expect(await readDocumentVersion(document, document.versions![0])).toEqual(
		new Uint8Array([MAX_DOCUMENT_VERSIONS + 1]),
	  );
	});

	it('should throw when reading a version that is not in the document', async () => {
	  const document = await addLibraryDocument('Report.docx', new Uint8Array([1]));

	  await expect(
		readDocumentVersion(document, { fileName: 'other-v1.docx', savedAt: 1, size: 1 }),
	  ).rejects.toThrow('no longer exists');
	});
  });

  it('should list the favorites first when a document is pinned', async () => {
	const nowSpy = jest.spyOn(Date, 'now');
	nowSpy.mockReturnValueOnce(1000).mockReturnValueOnce(2000);
	const older = await addLibraryDocument('Old.docx', new Uint8Array([1]));
	await addLibraryDocument('New.docx', new Uint8Array([2]));
	nowSpy.mockRestore();

	const pinned = await setDocumentPinned(older, true);

	expect(pinned.pinned).toBe(true);
	expect((await listLibraryDocuments()).map((document) => document.name)).toEqual(['Old.docx', 'New.docx']);
  });

  it('should replace the old thumbnail file when a new thumbnail is saved', async () => {
	const document = await addLibraryDocument('Report.docx', new Uint8Array([1]));
	mockFiles.set('file:///cache/first.jpg', new Uint8Array([7]));
	mockFiles.set('file:///cache/second.jpg', new Uint8Array([8]));
	const nowSpy = jest.spyOn(Date, 'now');
	nowSpy.mockReturnValueOnce(5000);
	const first = await saveDocumentThumbnail(document, 'file:///cache/first.jpg');
	nowSpy.mockReturnValueOnce(6000);
	const second = await saveDocumentThumbnail(first, 'file:///cache/second.jpg');
	nowSpy.mockRestore();

	expect(second.thumbnail).not.toBe(first.thumbnail);
	expect(mockFiles.has(`${LIBRARY_URI}/${first.thumbnail}`)).toBe(false);
	expect(mockFiles.get(`${LIBRARY_URI}/${second.thumbnail}`)).toEqual(new Uint8Array([8]));
  });

  it('should delete the versions and the thumbnail too when a document is deleted', async () => {
	const document = await addLibraryDocument('Report.docx', new Uint8Array([1]));
	await saveLibraryDocument(document, new Uint8Array([2]));
	mockFiles.set('file:///cache/shot.jpg', new Uint8Array([7]));
	await saveDocumentThumbnail(document, 'file:///cache/shot.jpg');
	mockFiles.delete('file:///cache/shot.jpg');

	await deleteLibraryDocument(document);

	expect([...mockFiles.keys()]).toEqual([`${LIBRARY_URI}/index.json`]);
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
