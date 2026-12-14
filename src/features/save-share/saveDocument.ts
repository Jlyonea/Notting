import { Directory, File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

import { DOCX_MIME_TYPE } from '../../shared/docx/namespaces';

const DOCX_UTI = 'org.openxmlformats.wordprocessingml.document';

/**
 * Lets the user pick a folder and writes the document there. Returns the saved file URI, or null if canceled.
 */
export async function saveDocumentAs(fileName: string, data: Uint8Array): Promise<string | null> {
  let directory: Directory;
  try {
	directory = await Directory.pickDirectoryAsync();
  } catch (error) {
	if (error instanceof Error && /cancel/i.test(error.message)) {
	  return null;
	}
	throw error;
  }

  const file = directory.createFile(fileName, DOCX_MIME_TYPE);
  await file.write(data);
  return file.uri;
}

export async function shareDocument(fileName: string, data: Uint8Array): Promise<void> {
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
	mimeType: DOCX_MIME_TYPE,
	UTI: DOCX_UTI,
	dialogTitle: 'Compartilhar documento',
  });
}
