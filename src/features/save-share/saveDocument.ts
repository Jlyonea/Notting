import { Directory, File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

import { DOCX_MIME_TYPE } from '../../shared/docx/namespaces';

export interface FileFormat {
  mimeType: string;
  uti: string;
  shareDialogTitle: string;
}

export const DOCX_FORMAT: FileFormat = {
  mimeType: DOCX_MIME_TYPE,
  uti: 'org.openxmlformats.wordprocessingml.document',
  shareDialogTitle: 'Compartilhar documento',
};

export const PDF_FORMAT: FileFormat = {
  mimeType: 'application/pdf',
  uti: 'com.adobe.pdf',
  shareDialogTitle: 'Compartilhar PDF',
};

/**
 * Lets the user pick a folder and writes the file there. Returns the saved file URI, or null if canceled.
 */
export async function saveDocumentAs(
  fileName: string,
  data: Uint8Array,
  format: FileFormat = DOCX_FORMAT,
): Promise<string | null> {
  let directory: Directory;
  try {
	directory = await Directory.pickDirectoryAsync();
  } catch (error) {
	if (error instanceof Error && /cancel/i.test(error.message)) {
	  return null;
	}
	throw error;
  }

  const file = directory.createFile(fileName, format.mimeType);
  await file.write(data);
  return file.uri;
}

export async function shareDocument(fileName: string, data: Uint8Array, format: FileFormat = DOCX_FORMAT): Promise<void> {
  if (!(await Sharing.isAvailableAsync())) {
	throw new Error('Sharing is not available on this device.');
  }

  const file = new File(Paths.cache, fileName);
  if (file.exists) {
	file.delete();
  }
  file.create();
  await file.write(data);

  await Sharing.shareAsync(file.uri, {
	mimeType: format.mimeType,
	UTI: format.uti,
	dialogTitle: format.shareDialogTitle,
  });
}
