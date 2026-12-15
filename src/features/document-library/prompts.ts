import { showDialog } from '../../shared/ui/dialogRequests';

import { formatUpdatedAt } from './documentDetails';

export type UnsavedChangesChoice = 'save' | 'discard' | 'cancel';
export type DuplicateDocumentChoice = 'replace' | 'keepBoth' | 'cancel';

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
