import * as ImagePicker from 'expo-image-picker';

export type PermissionState = 'granted' | 'denied' | 'pending';

export interface AppPermissions {
  camera: PermissionState;
  photos: PermissionState;
}

interface PermissionResponseLike {
  granted: boolean;
  status: string;
}

export function toPermissionState(response: PermissionResponseLike): PermissionState {
  if (response.granted) {
	return 'granted';
  }
  return response.status === 'undetermined' ? 'pending' : 'denied';
}

export function hasDeniedPermission(permissions: AppPermissions): boolean {
  return permissions.camera === 'denied' || permissions.photos === 'denied';
}

export async function getAppPermissions(): Promise<AppPermissions> {
  const [camera, photos] = await Promise.all([
	ImagePicker.getCameraPermissionsAsync(),
	ImagePicker.getMediaLibraryPermissionsAsync(),
  ]);
  return { camera: toPermissionState(camera), photos: toPermissionState(photos) };
}

/**
 * Asks for every permission the app uses. Word documents need none: the user picks each file in the Android picker.
 * On Android 13 and newer the photo picker needs no permission, so the photos request is granted without a prompt.
 */
export async function requestAppPermissions(): Promise<AppPermissions> {
  // One request at a time: Android shows a single permission prompt at once.
  const camera = await ImagePicker.requestCameraPermissionsAsync();
  const photos = await ImagePicker.requestMediaLibraryPermissionsAsync();
  return { camera: toPermissionState(camera), photos: toPermissionState(photos) };
}
