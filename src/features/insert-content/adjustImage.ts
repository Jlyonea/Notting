import { File, Paths } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';

import type { ImageFile } from '../../shared/docx/imageBlock';
import type { InsertImage } from '../../shared/docx/imageParagraph';
import type { SourceImage } from './pickImage';
import type { ImageRotation } from './imageSizing';
import { calculateOutputSize, resolveOutputExtension } from './imageSizing';

/** Image ready to be inserted, without the size choice (widthRatio), which is applied on insert. */
export interface PreparedImage extends InsertImage {
  /** File shown in the panel. */
  previewUri: string;
  /** Small data URI shown in the document preview before the user confirms. */
  draftUri: string;
}

const IMAGE_QUALITY = 0.8;
const DRAFT_WIDTH_PX = 320;
const DRAFT_QUALITY = 0.6;
const DOCUMENT_IMAGE_FILE_NAME = 'notting-document-image';

/**
 * Copies a picture of the document to the cache and reads its size, so it can be shown, rotated and resized
 * like a picture chosen by the user.
 */
export async function loadDocumentImage(image: ImageFile): Promise<SourceImage> {
  // A new name each time, so the image components do not show a cached older picture.
  const file = new File(Paths.cache, `${DOCUMENT_IMAGE_FILE_NAME}-${Date.now()}.${image.extension}`);
  file.create({ overwrite: true });
  await file.write(image.data);
  const rendered = await ImageManipulator.manipulate(file.uri).renderAsync();
  return { uri: file.uri, width: rendered.width, height: rendered.height, extension: image.extension };
}

/**
 * Rotates and compresses the chosen image so the document does not grow too much.
 */
export async function prepareImage(source: SourceImage, rotation: ImageRotation): Promise<PreparedImage> {
  const extension = resolveOutputExtension(source.extension);
  const format = extension === 'png' ? SaveFormat.PNG : SaveFormat.JPEG;
  const size = calculateOutputSize(source.width, source.height, rotation);

  const context = ImageManipulator.manipulate(source.uri);
  if (rotation !== 0) {
	context.rotate(rotation);
  }
  context.resize(size);
  const rendered = await context.renderAsync();
  const saved = await rendered.saveAsync({ format, compress: IMAGE_QUALITY });

  const draftContext = ImageManipulator.manipulate(saved.uri);
  draftContext.resize({ width: Math.min(DRAFT_WIDTH_PX, saved.width) });
  const draftRendered = await draftContext.renderAsync();
  const draft = await draftRendered.saveAsync({ format, compress: DRAFT_QUALITY, base64: true });
  if (!draft.base64) {
	throw new Error('The image preview could not be created.');
  }

  return {
	data: await new File(saved.uri).bytes(),
	extension,
	widthPx: saved.width,
	heightPx: saved.height,
	previewUri: saved.uri,
	draftUri: `data:image/${extension};base64,${draft.base64}`,
  };
}
