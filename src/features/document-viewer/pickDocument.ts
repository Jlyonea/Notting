import * as DocumentPicker from 'expo-document-picker';
import { File } from 'expo-file-system';

import { DOCX_MIME_TYPE } from '../../shared/docx/namespaces';

export interface OpenedDocument {
  name: string;
  data: Uint8Array;
}

export async function pickDocument(): Promise<OpenedDocument | null> {
  // The picked content:// URI is read directly. A copy in the cache directory is not used because Expo Go only
  // lets each project read its own cache folder, and the picker copies into the cache folder of Expo Go itself.
  const result = await DocumentPicker.getDocumentAsync({
	type: DOCX_MIME_TYPE,
	copyToCacheDirectory: false,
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
