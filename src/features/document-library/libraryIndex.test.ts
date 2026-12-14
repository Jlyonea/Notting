import type { LibraryDocument } from './libraryIndex';
import {
  addVersion,
  countDocumentsWithRecovery,
  createDocumentId,
  createRecoveryFileName,
  createThumbnailFileName,
  createUniqueName,
  createVersionFileName,
  filterDocumentsByName,
  findDocumentByName,
  parseLibraryIndex,
  removeDocument,
  serializeLibraryIndex,
  sortByMostRecent,
  sortForLibrary,
  upsertDocument,
  withoutRecovery,
  withRecovery,
} from './libraryIndex';

function createDocument(overrides: Partial<LibraryDocument> = {}): LibraryDocument {
  return {
	id: 'abc-000001',
	name: 'Report.docx',
	fileName: 'abc-000001.docx',
	createdAt: 1000,
	updatedAt: 1000,
	size: 10,
	...overrides,
  };
}

describe('libraryIndex', () => {
  describe('createUniqueName', () => {
	it('should keep the name when it is not used yet', () => {
	  expect(createUniqueName('Report.docx', ['Other.docx'])).toBe('Report.docx');
	});

	it('should add a counter before the extension when the name is already used', () => {
	  expect(createUniqueName('Report.docx', ['report.DOCX'])).toBe('Report (2).docx');
	});

	it('should use the next free counter when the numbered names are also used', () => {
	  expect(createUniqueName('Report.docx', ['Report.docx', 'Report (2).docx'])).toBe('Report (3).docx');
	});
  });

  describe('findDocumentByName', () => {
	it('should find the document ignoring case and surrounding spaces when the names match', () => {
	  const document = createDocument();

	  expect(findDocumentByName([document], '  REPORT.docx ')).toBe(document);
	});

	it('should return undefined when no document has the name', () => {
	  expect(findDocumentByName([createDocument()], 'Other.docx')).toBeUndefined();
	});
  });

  describe('upsertDocument', () => {
	it('should replace the document when the id already exists', () => {
	  const original = createDocument();
	  const updated = createDocument({ updatedAt: 2000 });

	  expect(upsertDocument([original], updated)).toEqual([updated]);
	});

	it('should append the document when the id is new', () => {
	  const first = createDocument();
	  const second = createDocument({ id: 'abc-000002', fileName: 'abc-000002.docx' });

	  expect(upsertDocument([first], second)).toEqual([first, second]);
	});
  });

  it('should remove only the document with the id when removing a document', () => {
	const first = createDocument();
	const second = createDocument({ id: 'abc-000002', fileName: 'abc-000002.docx' });

	expect(removeDocument([first, second], first.id)).toEqual([second]);
  });

  it('should return the most recently updated first when sorting', () => {
	const older = createDocument({ id: 'a', updatedAt: 1 });
	const newer = createDocument({ id: 'b', updatedAt: 2 });

	expect(sortByMostRecent([older, newer]).map((document) => document.id)).toEqual(['b', 'a']);
  });

  it('should return the favorites first and then the most recent when sorting for the library', () => {
	const older = createDocument({ id: 'a', updatedAt: 1 });
	const newer = createDocument({ id: 'b', updatedAt: 3 });
	const pinned = createDocument({ id: 'c', updatedAt: 2, pinned: true });

	expect(sortForLibrary([older, newer, pinned]).map((document) => document.id)).toEqual(['c', 'b', 'a']);
  });

  describe('filterDocumentsByName', () => {
	it('should match ignoring case and accents when the query is part of the name', () => {
	  const report = createDocument({ id: 'a', name: 'Relatório Anual.docx' });
	  const other = createDocument({ id: 'b', name: 'Contrato.docx' });

	  expect(filterDocumentsByName([report, other], 'RELATORIO')).toEqual([report]);
	});

	it('should return every document when the query is blank', () => {
	  const documents = [createDocument()];

	  expect(filterDocumentsByName(documents, '  ')).toBe(documents);
	});
  });

  describe('addVersion', () => {
	const version = (savedAt: number) => ({ fileName: createVersionFileName('abc', savedAt), savedAt, size: 1 });

	it('should add the version as the newest when there is room', () => {
	  const result = addVersion([version(1)], version(2), 3);

	  expect(result.kept.map((item) => item.savedAt)).toEqual([2, 1]);
	  expect(result.removed).toEqual([]);
	});

	it('should drop the oldest versions when the limit is exceeded', () => {
	  const result = addVersion([version(2), version(1)], version(3), 2);

	  expect(result.kept.map((item) => item.savedAt)).toEqual([3, 2]);
	  expect(result.removed.map((item) => item.savedAt)).toEqual([1]);
	});

	it('should replace the version that uses the same file', () => {
	  const result = addVersion([version(1)], { ...version(1), size: 5 }, 3);

	  expect(result.kept).toEqual([{ ...version(1), size: 5 }]);
	});
  });

  it('should create safe file names for versions and thumbnails', () => {
	expect(createVersionFileName('abc-1', 36)).toBe('abc-1-v10.docx');
	expect(createThumbnailFileName('abc-1', 36)).toBe('abc-1-thumb-10.jpg');
  });

  describe('createDocumentId', () => {
	it('should generate another id when the first one is already used', () => {
	  const randomValues = [0, 0.5];
	  const random = () => randomValues.shift() ?? 0.9;
	  const usedId = createDocumentId([], 1000, () => 0);

	  const id = createDocumentId([usedId], 1000, random);

	  expect(id).not.toBe(usedId);
	  expect(id).toMatch(/^[a-z0-9]+-[a-z0-9]{6}$/);
	});
  });

  describe('parseLibraryIndex', () => {
	it('should return the documents when the index was serialized by the app', () => {
	  const documents = [createDocument()];

	  expect(parseLibraryIndex(serializeLibraryIndex(documents))).toEqual(documents);
	});

	it('should throw when a document has an unsafe file name', () => {
	  const json = serializeLibraryIndex([createDocument({ fileName: '../secret.docx' })]);

	  expect(() => parseLibraryIndex(json)).toThrow('invalid format');
	});

	it('should throw when the index version is unknown', () => {
	  expect(() => parseLibraryIndex('{"version":99,"documents":[]}')).toThrow('invalid format');
	});

	it('should keep the recovery copy when the index was serialized with one', () => {
	  const recovery = { fileName: createRecoveryFileName('abc-000001'), createdAt: 2000, size: 12 };
	  const documents = [withRecovery(createDocument(), recovery)];

	  expect(parseLibraryIndex(serializeLibraryIndex(documents))).toEqual(documents);
	});

	it('should throw when the recovery copy has an unsafe file name', () => {
	  const document = withRecovery(createDocument(), { fileName: '../secret.docx', createdAt: 2000, size: 1 });

	  expect(() => parseLibraryIndex(serializeLibraryIndex([document]))).toThrow('invalid format');
	});

	it('should keep the versions, favorite flag and thumbnail when the index was serialized with them', () => {
	  const documents = [
		createDocument({
		  versions: [{ fileName: createVersionFileName('abc-000001', 500), savedAt: 500, size: 3 }],
		  pinned: true,
		  thumbnail: createThumbnailFileName('abc-000001', 600),
		}),
	  ];

	  expect(parseLibraryIndex(serializeLibraryIndex(documents))).toEqual(documents);
	});

	it('should throw when a version or the thumbnail has an unsafe file name', () => {
	  const badVersion = createDocument({ versions: [{ fileName: '../x.docx', savedAt: 1, size: 1 }] });
	  const badThumbnail = createDocument({ thumbnail: '../x.jpg' });

	  expect(() => parseLibraryIndex(serializeLibraryIndex([badVersion]))).toThrow('invalid format');
	  expect(() => parseLibraryIndex(serializeLibraryIndex([badThumbnail]))).toThrow('invalid format');
	});
  });

  describe('recovery copy helpers', () => {
	it('should name the copy file after the document id when creating the recovery file name', () => {
	  expect(createRecoveryFileName('abc-000001')).toBe('abc-000001-recovery.docx');
	});

	it('should remove only the recovery field when removing the copy', () => {
	  const document = createDocument();
	  const withCopy = withRecovery(document, { fileName: 'abc-000001-recovery.docx', createdAt: 2000, size: 1 });

	  const result = withoutRecovery(withCopy);

	  expect(result).toEqual(document);
	  expect('recovery' in result).toBe(false);
	});

	it('should count only the documents with a copy when counting recovery copies', () => {
	  const withCopy = withRecovery(createDocument(), { fileName: 'abc-000001-recovery.docx', createdAt: 2000, size: 1 });

	  expect(countDocumentsWithRecovery([withCopy, createDocument({ id: 'other' })])).toBe(1);
	});
  });
});
