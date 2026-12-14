import { getBodyBlocks } from './bodyBlocks';
import { loadDocxPackage } from './docxPackage';
import { createTestDocx, paragraphXml, TEST_SECTION_PROPERTIES } from './testing/createTestDocx';

describe('getBodyBlocks', () => {
  it('should return paragraphs and tables but not the section properties when the body has all of them', async () => {
	const table = `<w:tbl><w:tr><w:tc>${paragraphXml('Cell')}</w:tc></w:tr></w:tbl>`;
	const data = await createTestDocx(paragraphXml('First') + table + TEST_SECTION_PROPERTIES);
	const { document } = await loadDocxPackage(data);

	const blocks = getBodyBlocks(document);

	expect(blocks.map((block) => block.localName)).toEqual(['p', 'tbl']);
  });

  it('should not return nested paragraphs when a table contains paragraphs', async () => {
	const table = `<w:tbl><w:tr><w:tc>${paragraphXml('A')}${paragraphXml('B')}</w:tc></w:tr></w:tbl>`;
	const { document } = await loadDocxPackage(await createTestDocx(table));

	expect(getBodyBlocks(document)).toHaveLength(1);
  });
});
