import { showDialog } from '../../shared/ui/dialogRequests';

export type PdfDestination = 'save' | 'share' | 'cancel';

export function askPdfDestination(fileName: string): Promise<PdfDestination> {
  return showDialog<PdfDestination>({
	tone: 'success',
	icon: '📄',
	title: 'PDF pronto',
	subject: fileName,
	message: 'O PDF foi gerado. O que deseja fazer com ele?',
	buttons: [
	  { value: 'save', label: 'Salvar na pasta', icon: '📁', variant: 'primary' },
	  { value: 'share', label: 'Compartilhar', icon: '📤', variant: 'neutral' },
	  { value: 'cancel', label: 'Cancelar', variant: 'ghost' },
	],
	cancelValue: 'cancel',
  });
}
