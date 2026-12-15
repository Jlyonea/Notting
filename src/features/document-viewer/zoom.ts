/** Zoom relative to "fit to width": 1 (FIT_ZOOM) shows the whole page width on the screen. */
export const FIT_ZOOM = 1;
export const MIN_ZOOM = 0.4;
export const MAX_ZOOM = 4;
export const ZOOM_STEP = 1.25;

export function clampZoom(zoom: number): number {
  if (!Number.isFinite(zoom)) {
	return FIT_ZOOM;
  }
  return Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, zoom));
}

export function isFitZoom(zoom: number): boolean {
  return Math.abs(zoom - FIT_ZOOM) < 0.01;
}

/**
 * Next zoom for the - and + buttons. Stops at the fit width on the way, so it is always reachable.
 */
export function stepZoom(zoom: number, factor: number): number {
  const current = clampZoom(zoom);
  const next = clampZoom(current * factor);
  const crossesFit = (current < FIT_ZOOM && next > FIT_ZOOM) || (current > FIT_ZOOM && next < FIT_ZOOM);
  return crossesFit ? FIT_ZOOM : next;
}

export function formatZoom(zoom: number): string {
  return `${Math.round(clampZoom(zoom) * 100)}%`;
}
