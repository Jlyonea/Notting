/**
 * Rounds the value to the nearest step counted from min and keeps it inside [min, max].
 */
export function snapToStep(value: number, min: number, max: number, step = 1): number {
  if (!(step > 0)) {
	throw new Error('Slider step must be positive.');
  }
  if (!Number.isFinite(value)) {
	return min;
  }
  const snapped = min + Math.round((value - min) / step) * step;
  const clamped = Math.min(max, Math.max(min, snapped));
  // Removes floating point noise such as 0.30000000000000004.
  return Number(clamped.toFixed(6));
}

/**
 * Converts a position on the track (0 = start, width = end) to a slider value.
 */
export function positionToValue(position: number, width: number, min: number, max: number, step = 1): number {
  if (!(width > 0)) {
	return min;
  }
  const fraction = Math.min(1, Math.max(0, position / width));
  return snapToStep(min + fraction * (max - min), min, max, step);
}

/**
 * Fraction (0-1) of the track filled for the value.
 */
export function valueToFraction(value: number, min: number, max: number): number {
  if (!(max > min) || !Number.isFinite(value)) {
	return 0;
  }
  return Math.min(1, Math.max(0, (value - min) / (max - min)));
}
