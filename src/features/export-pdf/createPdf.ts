import { File } from 'expo-file-system';
import * as Print from 'expo-print';

import { base64ToBytes } from '../../shared/encoding/base64';
import { buildPrintHtml } from './printHtml';

/**
 * Prints the pages rendered by the preview to a PDF and returns its bytes.
 */
export async function createPdf(pagesHtml: string, widthPt: number, heightPt: number): Promise<Uint8Array> {
  const page = buildPrintHtml(pagesHtml, widthPt, heightPt);
  // expo-print takes the size in pixels at 72 PPI, which is the same as points. The bytes come back as base64
  // because the PDF file is written to a cache folder that the app may not be allowed to read (Expo Go).
  const { uri, base64 } = await Print.printToFileAsync({
	html: page.html,
	width: page.widthPt,
	height: page.heightPt,
	base64: true,
  });
  try {
	if (!base64) {
	  throw new Error('The PDF could not be created.');
	}
	return base64ToBytes(base64);
  } finally {
	deleteTemporaryFile(uri);
  }
}

function deleteTemporaryFile(uri: string) {
  try {
	new File(uri).delete();
  } catch {
	// Android clears the cache folder by itself when it needs space.
  }
}
