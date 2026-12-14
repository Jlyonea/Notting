import { Alert } from 'react-native';

import { formatUpdatedAt } from './documentDetails';

export type UnsavedChangesChoice = 'save' | 'discard' | 'cancel';
export type DuplicateDocumentChoice = 'replace' | 'keepBoth' | 'cancel';

export function askUnsavedChanges(documentName: string): Promise<UnsavedChangesChoice> {
  return new Promise((resolve) => {
	Alert.alert(
	  'Salvar alterações?',
	  `"${documentName}" tem alterações que não foram salvas.`,
	  [
		{ text: 'Cancelar', style: 'cancel', onPress: () => resolve('cancel') },
		{ text: 'Descartar', style: 'destructive', onPress: () => resolve('discard') },
		{ text: 'Salvar', onPress: () => resolve('save') },
	  ],
	  { cancelable: true, onDismiss: () => resolve('cancel') },
	);
  });
}

export function askDuplicateDocument(documentName: string): Promise<DuplicateDocumentChoice> {
  return new Promise((resolve) => {
	Alert.alert(
	  'Documento já existe',
	  `Já existe um documento chamado "${documentName}" na lista.`,
	  [
		{ text: 'Cancelar', style: 'cancel', onPress: () => resolve('cancel') },
		{ text: 'Manter os dois', onPress: () => resolve('keepBoth') },
		{ text: 'Substituir', style: 'destructive', onPress: () => resolve('replace') },
	  ],
	  { cancelable: true, onDismiss: () => resolve('cancel') },
	);
  });
}

export function confirmDeleteDocument(documentName: string, hasRecovery = false): Promise<boolean> {
  const recoveryNote = hasRecovery ? ' A cópia não salva também será apagada.' : '';
  return new Promise((resolve) => {
	Alert.alert(
	  'Excluir documento?',
	  `"${documentName}" será removido do Notting.${recoveryNote} Arquivos já exportados não são afetados.`,
	  [
		{ text: 'Cancelar', style: 'cancel', onPress: () => resolve(false) },
		{ text: 'Excluir', style: 'destructive', onPress: () => resolve(true) },
	  ],
	  { cancelable: true, onDismiss: () => resolve(false) },
	);
  });
}

export function confirmReplaceWithRecovery(documentName: string, previousVersionSavedAt: number): Promise<boolean> {
  return new Promise((resolve) => {
	Alert.alert(
	  'Substituir a versão anterior?',
	  `A versão anterior de "${documentName}" (salva em ${formatUpdatedAt(previousVersionSavedAt)}) será substituída por esta cópia.`,
	  [
		{ text: 'Cancelar', style: 'cancel', onPress: () => resolve(false) },
		{ text: 'Substituir', onPress: () => resolve(true) },
	  ],
	  { cancelable: true, onDismiss: () => resolve(false) },
	);
  });
}

export function confirmDiscardRecovery(documentName: string, copyCreatedAt: number): Promise<boolean> {
  return new Promise((resolve) => {
	Alert.alert(
	  'Descartar cópia não salva?',
	  `A cópia de "${documentName}" criada em ${formatUpdatedAt(copyCreatedAt)} será apagada. A versão anterior salva continua na lista.`,
	  [
		{ text: 'Cancelar', style: 'cancel', onPress: () => resolve(false) },
		{ text: 'Descartar', style: 'destructive', onPress: () => resolve(true) },
	  ],
	  { cancelable: true, onDismiss: () => resolve(false) },
	);
  });
}

export function confirmRestoreVersion(documentName: string, versionSavedAt: number): Promise<boolean> {
  return new Promise((resolve) => {
	Alert.alert(
	  'Restaurar esta versão?',
	  `"${documentName}" voltará a ficar como estava em ${formatUpdatedAt(versionSavedAt)}. A versão atual não é perdida: ela entra no histórico.`,
	  [
		{ text: 'Cancelar', style: 'cancel', onPress: () => resolve(false) },
		{ text: 'Restaurar', onPress: () => resolve(true) },
	  ],
	  { cancelable: true, onDismiss: () => resolve(false) },
	);
  });
}
