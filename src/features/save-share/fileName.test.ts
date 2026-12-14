import { buildEditedFileName } from './fileName';

describe('buildEditedFileName', () => {
  it('should add the Notting suffix before the extension when the name ends with .docx', () => {
	expect(buildEditedFileName('Report.docx')).toBe('Report (Notting).docx');
  });

  it('should not repeat the suffix when the file was already edited by Notting', () => {
	expect(buildEditedFileName('Report (Notting).DOCX')).toBe('Report (Notting).docx');
  });

  it('should replace invalid characters when the name contains them', () => {
	expect(buildEditedFileName('a/b:c.docx')).toBe('a_b_c (Notting).docx');
  });

  it('should use a default name when the name is empty', () => {
	expect(buildEditedFileName('.docx')).toBe('documento (Notting).docx');
  });
});
