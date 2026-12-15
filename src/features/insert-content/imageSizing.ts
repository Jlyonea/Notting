import type { ImageExtension } from '../../shared/docx/imageParagraph';

export type ImageRotation = 0 | 90 | 180 | 270;

/** Limits of the image width chosen with the slider, in percent of the page content width. */
export const MIN_IMAGE_WIDTH_PERCENT = 10;
export const MAX_IMAGE_WIDTH_PERCENT = 100;
/** A new image starts at half of the page width. */
export const DEFAULT_IMAGE_WIDTH_PERCENT = 50;

/**
 * Rounds the percent to a whole number inside the slider limits. Invalid values fall back to the default.
 */
export function clampImageWidthPercent(percent: number): number {
  if (!Number.isFinite(percent)) {
	return DEFAULT_IMAGE_WIDTH_PERCENT;
  }
  return Math.min(MAX_IMAGE_WIDTH_PERCENT, Math.max(MIN_IMAGE_WIDTH_PERCENT, Math.round(percent)));
}

/** Fraction (0-1] of the page content width used when the image is inserted. */
export function toImageWidthRatio(percent: number): number {
  return clampImageWidthPercent(percent) / 100;
}

/** Above this width there is too little room for text beside the image. */
export const MAX_WIDTH_PERCENT_WITH_TEXT_BESIDE = 60;
export const DEFAULT_WIDTH_PERCENT_WITH_TEXT_BESIDE = 40;

/**
 * Width suggested when the user puts the text beside the image: a wide image is reduced so the text has room;
 * a width the user already made narrow is kept.
 */
export function fitWidthForTextBeside(percent: number): number {
  return percent > MAX_WIDTH_PERCENT_WITH_TEXT_BESIDE ? DEFAULT_WIDTH_PERCENT_WITH_TEXT_BESIDE : percent;
}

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
