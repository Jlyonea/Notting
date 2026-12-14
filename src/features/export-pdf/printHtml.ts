/** US Letter in points, used when the page size cannot be read from the preview. */
export const DEFAULT_PAGE_WIDTH_PT = 612;
export const DEFAULT_PAGE_HEIGHT_PT = 792;

function toPageSize(value: number, fallback: number): number {
  return Number.isFinite(value) && value > 0 ? Math.round(value) : fallback;
}

export interface PrintPage {
  html: string;
  widthPt: number;
  heightPt: number;
}

/**
 * Wraps the pages rendered by the preview in a printable HTML document: one page per Word page, no app styles.
 */
export function buildPrintHtml(pagesHtml: string, widthPt: number, heightPt: number): PrintPage {
  const width = toPageSize(widthPt, DEFAULT_PAGE_WIDTH_PT);
  const height = toPageSize(heightPt, DEFAULT_PAGE_HEIGHT_PT);
  const html = `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8" />
<style>
  @page { size: ${width}pt ${height}pt; margin: 0; }
  html, body { margin: 0; padding: 0; background: #ffffff; }
  .docx-wrapper { background: #ffffff !important; padding: 0 !important; display: block !important; }
  .docx-wrapper > section.docx { margin: 0 !important; box-shadow: none !important; page-break-after: always; break-after: page; }
  .docx-wrapper > section.docx:last-child { page-break-after: auto; break-after: auto; }
</style>
</head>
<body>
${pagesHtml}
</body>
</html>`;
  return { html, widthPt: width, heightPt: height };
}

/** "Relatório.docx" -> "Relatório.pdf". */
export function toPdfFileName(fileName: string): string {
  const baseName = fileName.replace(/\.docx$/i, '').trim();
  return `${baseName || 'documento'}.pdf`;
}
