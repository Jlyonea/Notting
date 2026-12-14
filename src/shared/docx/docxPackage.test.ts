import { getPartDirectory, getRelationshipsPath, loadDocxPackage, saveDocxPackage } from './docxPackage';
import { createTestDocx, paragraphXml } from './testing/createTestDocx';
import { createTextParagraph } from './textParagraph';

describe('docxPackage', () => {
  it('should resolve the main document path from the package relationships when it is not the default path', async () => {
	const data = await createTestDocx(paragraphXml('Hello'), { documentPath: 'word/document2.xml' });

	const docxPackage = await loadDocxPackage(data);

	expect(docxPackage.documentPath).toBe('word/document2.xml');
  });

  it('should throw when the file is not a zip package', async () => {
	const data = new Uint8Array([1, 2, 3, 4]);

	await expect(loadDocxPackage(data)).rejects.toThrow('not a valid Word document');
  });

  it('should return the relationships path when given a part path', () => {
	expect(getRelationshipsPath('word/document.xml')).toBe('word/_rels/document.xml.rels');
  });

  it('should return an empty directory when the part is at the package root', () => {
	expect(getPartDirectory('document.xml')).toBe('');
  });

  it('should keep the document changes when the package is saved and loaded again', async () => {
	const docxPackage = await loadDocxPackage(await createTestDocx(paragraphXml('First')));
	const body = docxPackage.document.getElementsByTagNameNS(
	  'http://schemas.openxmlformats.org/wordprocessingml/2006/main',
	  'body',
	).item(0)!;
	body.appendChild(createTextParagraph(docxPackage.document, 'Second'));

	const reloaded = await loadDocxPackage(await saveDocxPackage(docxPackage));

	expect(reloaded.document.documentElement?.textContent).toBe('FirstSecond');
  });
});
