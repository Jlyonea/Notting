import { DEFAULT_ERROR_MESSAGE, describeError, getTechnicalMessage } from './friendlyError';

describe('friendlyError', () => {
  describe('describeError', () => {
	it('should ask for the read permission and offer the settings when the file cannot be read', () => {
	  const result = describeError(
		new Error(
		  "Call to function 'FileSystemFile.bytes' has been rejected. Caused by: Missing read permission for accessing the file",
		),
	  );

	  expect(result.icon).toBe('🔒');
	  expect(result.message).toContain('permissão para ler este arquivo');
	  expect(result.action).toBe('openSettings');
	});

	it('should offer the settings when the camera permission was denied', () => {
	  const result = describeError(new Error('Camera permission was denied.'));

	  expect(result.message).toContain('câmera');
	  expect(result.action).toBe('openSettings');
	});

	it('should offer the settings when the photo library permission was denied', () => {
	  expect(describeError(new Error('Photo library permission was denied.')).action).toBe('openSettings');
	});

	it('should not offer the settings when the chosen folder is not writable', () => {
	  const result = describeError(new Error("Location 'content://folder' isn't writable."));

	  expect(result.message).toContain('gravar');
	  expect(result.action).toBeUndefined();
	});

	it('should explain the supported format when the file is not a docx', () => {
	  expect(describeError(new Error('Only Word documents (.docx) are supported.')).message).toContain('.docx');
	});

	it('should say the file is damaged when the docx cannot be unzipped', () => {
	  const result = describeError(new Error("End of data reached (data length = 0, asked index = 4). Corrupted zip ?"));

	  expect(result.message).toContain('danificado');
	});

	it('should say the file was not found when a stored document is missing', () => {
	  const result = describeError(new Error('"Report.docx" is no longer in the document library.'));

	  expect(result.message).toContain('não foi encontrado');
	});

	it('should use the default message and keep the technical details when the cause is unknown', () => {
	  const result = describeError(new Error('Something odd happened.'));

	  expect(result).toEqual({
		icon: '❌',
		message: DEFAULT_ERROR_MESSAGE,
		technicalDetails: 'Something odd happened.',
	  });
	});

	it('should use the given fallback message when the cause is unknown', () => {
	  expect(describeError(new Error('Rendering failed.'), 'Mensagem do chamador.').message).toBe(
		'Mensagem do chamador.',
	  );
	});
  });

  describe('getTechnicalMessage', () => {
	it('should return the text when the error is not an Error object', () => {
	  expect(getTechnicalMessage('plain text')).toBe('plain text');
	  expect(getTechnicalMessage(42)).toBe('42');
	});
  });
});
