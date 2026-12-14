import * as DocumentPicker from 'expo-document-picker';
import { File } from 'expo-file-system';

import { DOCX_MIME_TYPE } from '../../shared/docx/namespaces';

export interface OpenedDocument {
  name: string;
  data: Uint8Array;
}

export async function pickDocument(): Promise<OpenedDocument | null> {
  const result = await DocumentPicker.getDocumentAsync({
	type: DOCX_MIME_TYPE,
	copyToCacheDirectory: true,
	multiple: false,
  });
  if (result.canceled) {
	return null;
  }

  const asset = result.assets[0];
  if (!asset.name.toLowerCase().endsWith('.docx')) {
	throw new Error('Only Word documents (.docx) are supported.');
  }

  const data = await new File(asset.uri).bytes();
  return { name: asset.name, data };
}
