import { showDialog } from '../../shared/ui/dialogRequests';

import { formatUpdatedAt } from './documentDetails';

export type UnsavedChangesChoice = 'save' | 'discard' | 'cancel';
export type DuplicateDocumentChoice = 'replace' | 'keepBoth' | 'cancel';
export type OpenVersionChoice = 'recovery' | 'original' | 'cancel';
export type PendingRecoverySaveChoice = 'openCopy' | 'discardCopy' | 'saveAndDiscard' | 'saveAndKeep' | 'cancel';

export function askUnsavedChanges(documentName: string): Promise<UnsavedChangesChoice> {
  return showDialog<UnsavedChangesChoice>({
	tone: 'warning',
	icon: '💾',
	title: 'Salvar alterações?',
	subject: documentName,
	message: 'Este documento tem alterações que ainda não foram salvas.',
	buttons: [
	  { value: 'save', label: 'Salvar alterações', icon: '💾', variant: 'success' },
	  { value: 'discard', label: 'Descartar alterações', icon: '🗑', variant: 'danger' },
	  { value: 'cancel', label: 'Continuar editando', variant: 'ghost' },
	],
	cancelValue: 'cancel',
  });
}

export function askDuplicateDocument(documentName: string): Promise<DuplicateDocumentChoice> {
  return showDialog<DuplicateDocumentChoice>({
	tone: 'warning',
	icon: '📑',
	title: 'Documento já existe',
	subject: documentName,
	message: 'Já existe um documento com este nome na lista. O que deseja fazer?',
	buttons: [
	  { value: 'keepBoth', label: 'Manter os dois', icon: '➕', variant: 'primary' },
	  { value: 'replace', label: 'Substituir o da lista', icon: '♻️', variant: 'danger' },
	  { value: 'cancel', label: 'Cancelar', variant: 'ghost' },
	],
	cancelValue: 'cancel',
  });
}

export function confirmDeleteDocument(documentName: string, hasRecovery = false): Promise<boolean> {
  const recoveryNote = hasRecovery ? ' A cópia não salva também será apagada.' : '';
  return showDialog<boolean>({
	tone: 'danger',
	icon: '🗑️',
	title: 'Excluir documento?',
	subject: documentName,
	message: `O documento será removido do Notting.${recoveryNote} Arquivos que você já salvou ou compartilhou fora do app não são afetados.`,
	buttons: [
	  { value: true, label: 'Excluir', icon: '🗑', variant: 'danger' },
	  { value: false, label: 'Cancelar', variant: 'neutral' },
	],
	cancelValue: false,
  });
}

export function confirmReplaceWithRecovery(documentName: string, previousVersionSavedAt: number): Promise<boolean> {
  return showDialog<boolean>({
	tone: 'warning',
	icon: '♻️',
	title: 'Substituir a versão anterior?',
	subject: documentName,
	message: `A versão anterior (salva em ${formatUpdatedAt(previousVersionSavedAt)}) será substituída por esta cópia.`,
	buttons: [
	  { value: true, label: 'Substituir', icon: '✔', variant: 'primary' },
	  { value: false, label: 'Cancelar', variant: 'neutral' },
	],
	cancelValue: false,
  });
}

export function confirmDiscardRecovery(documentName: string, copyCreatedAt: number): Promise<boolean> {
  return showDialog<boolean>({
	tone: 'danger',
	icon: '🗑️',
	title: 'Descartar cópia não salva?',
	subject: documentName,
	message: `A cópia criada em ${formatUpdatedAt(copyCreatedAt)} será apagada. A versão anterior salva continua na lista.`,
	buttons: [
	  { value: true, label: 'Descartar cópia', icon: '🗑', variant: 'danger' },
	  { value: false, label: 'Cancelar', variant: 'neutral' },
	],
	cancelValue: false,
  });
}

export function askWhichVersion(
  documentName: string,
  copyCreatedAt: number,
  previousVersionSavedAt: number,
): Promise<OpenVersionChoice> {
  return showDialog<OpenVersionChoice>({
	tone: 'warning',
	icon: '📂',
	title: 'Qual versão abrir?',
	subject: documentName,
	message: `Este documento tem uma cópia não salva, criada em ${formatUpdatedAt(copyCreatedAt)}. A versão anterior foi salva em ${formatUpdatedAt(previousVersionSavedAt)}.`,
	buttons: [
	  { value: 'recovery', label: 'Abrir cópia não salva', icon: '⚠️', variant: 'primary' },
	  { value: 'original', label: 'Abrir versão anterior', icon: '🕘', variant: 'neutral' },
	  { value: 'cancel', label: 'Cancelar', variant: 'ghost' },
	],
	cancelValue: 'cancel',
  });
}

/**
 * Asks what to do with an unsaved copy from an earlier session when the user saves the previous version.
 */
export function askPendingRecoveryOnSave(
  documentName: string,
  copyCreatedAt: number,
  hasChanges: boolean,
): Promise<PendingRecoverySaveChoice> {
  const copyDate = formatUpdatedAt(copyCreatedAt);
  if (hasChanges) {
	return showDialog<PendingRecoverySaveChoice>({
	  tone: 'warning',
	  icon: '💾',
	  title: 'Existe uma cópia não salva',
	  subject: documentName,
	  message: `Você está salvando a versão anterior. A cópia não salva de ${copyDate} não entra neste salvamento.`,
	  buttons: [
		{ value: 'saveAndDiscard', label: 'Salvar e apagar a cópia', icon: '💾', variant: 'success' },
		{ value: 'saveAndKeep', label: 'Salvar e manter a cópia', icon: '📄', variant: 'neutral' },
		{ value: 'cancel', label: 'Cancelar', variant: 'ghost' },
	  ],
	  cancelValue: 'cancel',
	});
  }
  return showDialog<PendingRecoverySaveChoice>({
	tone: 'warning',
	icon: '⚠️',
	title: 'Nada para salvar nesta versão',
	subject: documentName,
	message: `Esta é a versão anterior, sem alterações. As suas edições estão na cópia não salva de ${copyDate}: abra a cópia para revisar e salvar.`,
	buttons: [
	  { value: 'openCopy', label: 'Abrir cópia não salva', icon: '⚠️', variant: 'primary' },
	  { value: 'discardCopy', label: 'Apagar a cópia', icon: '🗑', variant: 'danger' },
	  { value: 'cancel', label: 'Manter como está', variant: 'ghost' },
	],
	cancelValue: 'cancel',
  });
}

export function confirmRestoreVersion(documentName: string, versionSavedAt: number): Promise<boolean> {
  return showDialog<boolean>({
	tone: 'info',
	icon: '🕘',
	title: 'Restaurar esta versão?',
	subject: documentName,
	message: `O documento voltará a ficar como estava em ${formatUpdatedAt(versionSavedAt)}. A versão atual não é perdida: ela entra no histórico.`,
	buttons: [
	  { value: true, label: 'Restaurar', icon: '↩', variant: 'primary' },
	  { value: false, label: 'Cancelar', variant: 'neutral' },
	],
	cancelValue: false,
  });
}
