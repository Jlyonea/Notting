import type { ImageExtension } from '../../shared/docx/imageParagraph';

export type ImageRotation = 0 | 90 | 180 | 270;

/** Image size options shown to the user, as a fraction of the page content width. */
export type ImageSizeOption = 'small' | 'medium' | 'large';

export const IMAGE_SIZE_RATIOS: Record<ImageSizeOption, number> = {
  small: 0.4,
  medium: 0.7,
  large: 1,
};

export const MAX_IMAGE_SIDE_PX = 1600;

export interface ImageSize {
  width: number;
  height: number;
}

export function rotateClockwise(rotation: ImageRotation): ImageRotation {
  return ((rotation + 90) % 360) as ImageRotation;
}

/**
 * Size of the image after the rotation, shrunk so that its longest side is at most maxSide.
 */
export function calculateOutputSize(
  width: number,
  height: number,
  rotation: ImageRotation,
  maxSide: number = MAX_IMAGE_SIDE_PX,
): ImageSize {
  if (!(width > 0) || !(height > 0)) {
	throw new Error('Image width and height must be positive.');
  }
  const isQuarterTurn = rotation === 90 || rotation === 270;
  const rotatedWidth = isQuarterTurn ? height : width;
  const rotatedHeight = isQuarterTurn ? width : height;
  const scale = Math.min(1, maxSide / Math.max(rotatedWidth, rotatedHeight));
  return {
	width: Math.max(1, Math.round(rotatedWidth * scale)),
	height: Math.max(1, Math.round(rotatedHeight * scale)),
  };
}

/** PNG keeps transparency; every other format is saved as JPEG, which is smaller for photos. */
export function resolveOutputExtension(extension: ImageExtension): 'png' | 'jpeg' {
  return extension === 'png' ? 'png' : 'jpeg';
}
