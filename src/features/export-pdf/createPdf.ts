import { File } from 'expo-file-system';
import * as Print from 'expo-print';

import { buildPrintHtml } from './printHtml';

/**
 * Prints the pages rendered by the preview to a PDF file and returns its bytes.
 */
export async function createPdf(pagesHtml: string, widthPt: number, heightPt: number): Promise<Uint8Array> {
  const page = buildPrintHtml(pagesHtml, widthPt, heightPt);
  // expo-print takes the size in pixels at 72 PPI, which is the same as points.
  const { uri } = await Print.printToFileAsync({ html: page.html, width: page.widthPt, height: page.heightPt });
  const file = new File(uri);
  try {
	return await file.bytes();
  } finally {
	if (file.exists) {
	  file.delete();
	}
  }
}
