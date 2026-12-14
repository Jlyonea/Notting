import type { LibraryDocument } from './libraryIndex';
import {
  countDocumentsWithRecovery,
  createDocumentId,
  createRecoveryFileName,
  createUniqueName,
  findDocumentByName,
  parseLibraryIndex,
  removeDocument,
  serializeLibraryIndex,
  sortByMostRecent,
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
