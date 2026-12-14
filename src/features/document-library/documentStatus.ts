import { formatUpdatedAt } from './documentDetails';

export type StatusTone = 'success' | 'warning' | 'danger' | 'info';

export interface StatusColors {
  text: string;
  background: string;
  border: string;
}

export const STATUS_COLORS: Record<StatusTone, StatusColors> = {
  success: { text: '#1b5e20', background: '#e8f5e9', border: '#66bb6a' },
  warning: { text: '#7a5600', background: '#fff8e1', border: '#f9a825' },
  danger: { text: '#b71c1c', background: '#ffebee', border: '#e53935' },
  info: { text: '#37474f', background: '#eceff1', border: '#b0bec5' },
};

export interface StatusMessage {
  tone: StatusTone;
  icon: string;
  text: string;
}

/**
 * Which version is open in the editor: the saved document or its unsaved recovery copy.
 */
export type DocumentSource = 'original' | 'recovery';

export interface EditorStatusInput {
  source: DocumentSource;
  hasChanges: boolean;
  savedAt: number;
  openedRecoveryCreatedAt?: number;
  pendingRecoveryCreatedAt?: number;
}

/**
 * Builds the messages shown under the editor toolbar, so the user always knows which version is open.
 */
export function getEditorStatusMessages(input: EditorStatusInput): StatusMessage[] {
  const savedAt = formatUpdatedAt(input.savedAt);

  if (input.source === 'recovery') {
	const messages: StatusMessage[] = [
	  {
		tone: 'warning',
		icon: '⚠️',
		text: `Cópia não salva, criada ao fechar o app em ${formatUpdatedAt(input.openedRecoveryCreatedAt ?? input.savedAt)}.`,
	  },
	  {
		tone: 'info',
		icon: '🕘',
		text: `Versão anterior salva em ${savedAt}. Toque em Salvar para substituí-la por esta cópia.`,
	  },
	];
	if (input.hasChanges) {
	  messages.push({ tone: 'warning', icon: '✏️', text: 'Há alterações novas ainda não salvas.' });
	}
	return messages;
  }

  const messages: StatusMessage[] = [
	input.hasChanges
	  ? { tone: 'warning', icon: '✏️', text: `Alterações não salvas · última versão salva em ${savedAt}` }
	  : { tone: 'success', icon: '✅', text: `Salvo no Notting · última atualização em ${savedAt}` },
  ];
  if (input.pendingRecoveryCreatedAt !== undefined) {
	messages.push({
	  tone: 'warning',
	  icon: '⚠️',
	  text: `Existe uma cópia não salva de ${formatUpdatedAt(input.pendingRecoveryCreatedAt)}. Abra em Documentos para revisar; se você editar esta versão e sair do app, a cópia será substituída.`,
	});
  }
  return messages;
}
