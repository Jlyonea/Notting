/** Extra button shown with the error, besides "OK". */
export type ErrorAction = 'openSettings';

/**
 * Error explained in words the user understands. The technical message is kept for support.
 */
export interface FriendlyError {
  icon: string;
  message: string;
  action?: ErrorAction;
  technicalDetails: string;
}

interface ErrorRule {
  pattern: RegExp;
  icon: string;
  message: string;
  action?: ErrorAction;
}

const SETTINGS_HINT = 'Toque em "Abrir configurações", entre em "Permissões" e';

// The first rule that matches wins, so the most specific rules come first.
const ERROR_RULES: ErrorRule[] = [
  {
	pattern: /missing read permission|isn't readable|read permission|permission denial/i,
	icon: '🔒',
	message:
	  'O Notting não recebeu permissão para ler este arquivo.\n\n' +
	  `${SETTINGS_HINT} permita o acesso a arquivos e fotos. Depois, escolha o documento de novo.\n\n` +
	  'Se o arquivo estiver no Google Drive ou em outro app, baixe-o para o celular antes.',
	action: 'openSettings',
  },
  {
	pattern: /missing write permission|isn't writable|write permission/i,
	icon: '🔒',
	message:
	  'O Notting não tem permissão para gravar neste local.\n\n' +
	  'Escolha outra pasta, como Downloads ou Documentos, e tente de novo.',
  },
  {
	pattern: /camera permission/i,
	icon: '📷',
	message: `O Notting precisa da câmera para tirar fotos.\n\n${SETTINGS_HINT} permita a Câmera.`,
	action: 'openSettings',
  },
  {
	pattern: /photo library permission|media library permission/i,
	icon: '🖼️',
	message: `O Notting precisa acessar suas fotos para inserir imagens.\n\n${SETTINGS_HINT} permita Fotos e vídeos.`,
	action: 'openSettings',
  },
  {
	pattern: /only word documents/i,
	icon: '📄',
	message:
	  'O Notting abre apenas documentos do Word no formato .docx.\n\n' +
	  'Se o arquivo for .doc (formato antigo), abra-o no Word ou no Google Docs, salve como .docx e tente de novo.',
  },
  {
	pattern:
	  /not a valid word document|has no body|content_types|end of central directory|corrupted zip|is this a zip file|end of data/i,
	icon: '⚠️',
	message:
	  'Este arquivo não parece ser um documento do Word válido ou está danificado.\n\n' +
	  'Abra o arquivo original no Word, salve de novo e tente outra vez.',
  },
  {
	pattern: /no space left|enospc|disk full|not enough space/i,
	icon: '💾',
	message:
	  'Não há espaço livre suficiente no celular.\n\n' +
	  'Apague fotos, vídeos ou apps que você não usa e tente de novo.',
  },
  {
	pattern: /out of ?memory/i,
	icon: '🧠',
	message:
	  'O documento ou a imagem é grande demais para o celular processar agora.\n\n' +
	  'Feche outros apps e tente de novo, ou use uma imagem menor.',
  },
  {
	pattern: /no longer exists|no longer in the document library|was not found|does not exist|filenotfound|enoent/i,
	icon: '🔍',
	message:
	  'O arquivo não foi encontrado. Ele pode ter sido apagado ou movido.\n\n' +
	  'Volte para a lista de documentos e tente de novo.',
  },
  {
	pattern: /did not respond in time|preview is not ready|preview is not available|preview has no size/i,
	icon: '⏳',
	message: 'A pré-visualização do documento ainda está carregando.\n\nAguarde alguns segundos e tente de novo.',
  },
  {
	pattern: /sharing is not available/i,
	icon: '📤',
	message:
	  'Este celular não permite compartilhar arquivos pelo Notting.\n\n' +
	  'Use "Salvar como" para gravar o arquivo em uma pasta.',
  },
  {
	pattern: /unsupported image format/i,
	icon: '🖼️',
	message: 'Este formato de imagem não é suportado.\n\nUse uma foto em JPG, PNG, GIF ou BMP.',
  },
  {
	pattern: /only paragraphs can be edited|cannot be deleted|out of range/i,
	icon: '✋',
	message: 'Este trecho do documento não pode ser alterado.\n\nToque em outro parágrafo e tente de novo.',
  },
];

export const DEFAULT_ERROR_MESSAGE =
  'Algo inesperado aconteceu.\n\nTente de novo. Se o problema continuar, feche e abra o Notting.';

export function getTechnicalMessage(error: unknown): string {
  if (error instanceof Error) {
	return error.message;
  }
  return typeof error === 'string' ? error : String(error);
}

/**
 * Explains an error to the user. Errors without a known cause get the fallback message.
 */
export function describeError(error: unknown, fallbackMessage: string = DEFAULT_ERROR_MESSAGE): FriendlyError {
  const technicalDetails = getTechnicalMessage(error);
  const rule = ERROR_RULES.find((item) => item.pattern.test(technicalDetails));
  if (!rule) {
	return { icon: '❌', message: fallbackMessage, technicalDetails };
  }
  return { icon: rule.icon, message: rule.message, action: rule.action, technicalDetails };
}
