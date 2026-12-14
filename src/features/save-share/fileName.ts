const DOCX_EXTENSION = '.docx';
const EDITED_SUFFIX = ' (Notting)';

/**
 * Builds the name of the edited copy, e.g. "Report.docx" -> "Report (Notting).docx".
 */
export function buildEditedFileName(originalName: string): string {
  const trimmed = originalName.trim();
  const baseName = trimmed.toLowerCase().endsWith(DOCX_EXTENSION)
	? trimmed.slice(0, -DOCX_EXTENSION.length)
	: trimmed;
  const safeBaseName = baseName.replace(/[\\/:*?"<>|]/g, '_') || 'documento';

  return safeBaseName.endsWith(EDITED_SUFFIX)
	? `${safeBaseName}${DOCX_EXTENSION}`
	: `${safeBaseName}${EDITED_SUFFIX}${DOCX_EXTENSION}`;
}
