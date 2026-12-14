import { Alert } from 'react-native';

export type PdfDestination = 'save' | 'share' | 'cancel';

export function askPdfDestination(fileName: string): Promise<PdfDestination> {
  return new Promise((resolve) => {
	Alert.alert(
	  '📄 PDF pronto',
	  `"${fileName}" foi gerado. O que deseja fazer?`,
	  [
		{ text: 'Cancelar', style: 'cancel', onPress: () => resolve('cancel') },
		{ text: 'Compartilhar', onPress: () => resolve('share') },
		{ text: 'Salvar na pasta', onPress: () => resolve('save') },
	  ],
	  { cancelable: true, onDismiss: () => resolve('cancel') },
	);
  });
}
