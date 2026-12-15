import * as ImagePicker from 'expo-image-picker';

import type { ImageExtension } from '../../shared/docx/imageParagraph';
import { resolveImageExtension } from '../../shared/docx/imageParagraph';

export type ImageSource = 'gallery' | 'camera';

/** Image chosen by the user, before rotation and compression. */
export interface SourceImage {
  uri: string;
  width: number;
  height: number;
  extension: ImageExtension;
}

const PICKER_OPTIONS: ImagePicker.ImagePickerOptions = {
  mediaTypes: ['images'],
  quality: 1,
  allowsEditing: true,
  exif: false,
};

export async function pickImage(source: ImageSource): Promise<SourceImage | null> {
  if (source === 'camera') {
	const permission = await ImagePicker.requestCameraPermissionsAsync();
	if (!permission.granted) {
	  throw new Error('Camera permission was denied.');
	}
  } else {
	// Granted without a prompt on Android 13 and newer, where the system photo picker needs no permission.
	const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
	if (!permission.granted) {
	  throw new Error('Photo library permission was denied.');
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
  return {
	uri: asset.uri,
	width: asset.width,
	height: asset.height,
	extension: resolveImageExtension(asset.mimeType, asset.fileName ?? asset.uri),
  };
}
