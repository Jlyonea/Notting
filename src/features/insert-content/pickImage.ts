import { File } from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';

import type { InsertImage } from '../../shared/docx/imageParagraph';
import { resolveImageExtension } from '../../shared/docx/imageParagraph';

export type ImageSource = 'gallery' | 'camera';

export interface PickedImage extends InsertImage {
  previewUri: string;
}

const PICKER_OPTIONS: ImagePicker.ImagePickerOptions = {
  mediaTypes: ['images'],
  quality: 0.7,
  allowsEditing: false,
  exif: false,
};

export async function pickImage(source: ImageSource): Promise<PickedImage | null> {
  if (source === 'camera') {
	const permission = await ImagePicker.requestCameraPermissionsAsync();
	if (!permission.granted) {
	  throw new Error('Camera permission was denied.');
	}
  }

  const result =
	source === 'camera'
	  ? await ImagePicker.launchCameraAsync(PICKER_OPTIONS)
	  : await ImagePicker.launchImageLibraryAsync(PICKER_OPTIONS);
  if (result.canceled) {
	return null;
  }

  const asset = result.assets[0];
  const extension = resolveImageExtension(asset.mimeType, asset.fileName ?? asset.uri);
  const data = await new File(asset.uri).bytes();

  return { previewUri: asset.uri, data, extension, widthPx: asset.width, heightPx: asset.height };
}
