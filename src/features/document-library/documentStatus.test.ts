import { getEditorStatusMessages } from './documentStatus';

const SAVED_AT = new Date(2026, 11, 14, 18, 30).getTime();
const COPY_AT = new Date(2026, 11, 14, 18, 45).getTime();

describe('getEditorStatusMessages', () => {
  it('should show a green saved message with the last update when the original has no changes', () => {
	const messages = getEditorStatusMessages({ source: 'original', hasChanges: false, savedAt: SAVED_AT });

	expect(messages).toEqual([
	  { tone: 'success', icon: '✅', text: 'Salvo no Notting · última atualização em 14/12/2026 18:30' },
	]);
  });

  it('should show a yellow unsaved message with the last saved date when the original has changes', () => {
	const messages = getEditorStatusMessages({ source: 'original', hasChanges: true, savedAt: SAVED_AT });

	expect(messages).toHaveLength(1);
	expect(messages[0].tone).toBe('warning');
	expect(messages[0].text).toContain('última versão salva em 14/12/2026 18:30');
  });

  it('should warn about the pending copy when the original is open and a recovery copy exists', () => {
	const messages = getEditorStatusMessages({
	  source: 'original',
	  hasChanges: false,
	  savedAt: SAVED_AT,
	  pendingRecoveryCreatedAt: COPY_AT,
	});

	expect(messages.map((message) => message.tone)).toEqual(['success', 'warning']);
	expect(messages[1].text).toContain('cópia não salva de 14/12/2026 18:45');
  });

  it('should explain the copy and the previous version when the recovery copy is open', () => {
	const messages = getEditorStatusMessages({
	  source: 'recovery',
	  hasChanges: false,
	  savedAt: SAVED_AT,
	  openedRecoveryCreatedAt: COPY_AT,
	});

	expect(messages.map((message) => message.tone)).toEqual(['warning', 'info']);
	expect(messages[0].text).toContain('criada ao fechar o app em 14/12/2026 18:45');
	expect(messages[1].text).toContain('Versão anterior salva em 14/12/2026 18:30');
  });

  it('should add a new changes warning when the recovery copy is open and was edited', () => {
	const messages = getEditorStatusMessages({
	  source: 'recovery',
	  hasChanges: true,
	  savedAt: SAVED_AT,
	  openedRecoveryCreatedAt: COPY_AT,
	});

	expect(messages).toHaveLength(3);
	expect(messages[2]).toEqual({ tone: 'warning', icon: '✏️', text: 'Há alterações novas ainda não salvas.' });
  });
});
