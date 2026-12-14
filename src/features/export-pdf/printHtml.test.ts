import { buildPrintHtml, DEFAULT_PAGE_HEIGHT_PT, DEFAULT_PAGE_WIDTH_PT, toPdfFileName } from './printHtml';

describe('buildPrintHtml', () => {
  it('uses the page size of the document and keeps the pages', () => {
	const result = buildPrintHtml('<div class="docx-wrapper"><section class="docx">Olá</section></div>', 595.3, 841.9);
	expect(result.widthPt).toBe(595);
	expect(result.heightPt).toBe(842);
	expect(result.html).toContain('@page { size: 595pt 842pt; margin: 0; }');
	expect(result.html).toContain('<section class="docx">Olá</section>');
	expect(result.html).toContain('<meta charset="utf-8" />');
  });

  it('falls back to Letter size when the size is invalid', () => {
	const result = buildPrintHtml('', Number.NaN, 0);
	expect(result.widthPt).toBe(DEFAULT_PAGE_WIDTH_PT);
	expect(result.heightPt).toBe(DEFAULT_PAGE_HEIGHT_PT);
  });

  it('breaks the page after every Word page except the last', () => {
	const { html } = buildPrintHtml('', 612, 792);
	expect(html).toContain('page-break-after: always');
	expect(html).toContain('section.docx:last-child { page-break-after: auto');
  });
});

describe('toPdfFileName', () => {
  it('replaces the Word extension', () => {
	expect(toPdfFileName('Relatório.docx')).toBe('Relatório.pdf');
	expect(toPdfFileName('ATA.DOCX')).toBe('ATA.pdf');
  });

  it('adds the extension when there is none and never returns an empty name', () => {
	expect(toPdfFileName('notas')).toBe('notas.pdf');
	expect(toPdfFileName('.docx')).toBe('documento.pdf');
  });
});
