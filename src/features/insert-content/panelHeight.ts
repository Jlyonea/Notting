/** Height of the scrollable part of the action panel until the user drags it. */
export const DEFAULT_PANEL_HEIGHT = 340;
/** Enough for the selected text line and the first tools; the rest scrolls. */
export const MIN_PANEL_HEIGHT = 120;
/** Part of the free space (screen minus keyboard) the panel can take, so the document stays in view. */
export const MAX_PANEL_HEIGHT_RATIO = 0.75;
/** Change applied by the screen reader increment and decrement actions. */
export const PANEL_HEIGHT_STEP = 40;

/**
 * Tallest panel allowed for the space left above the keyboard (keyboardHeight is 0 when it is closed).
 */
export function getMaxPanelHeight(windowHeight: number, keyboardHeight: number): number {
  const freeHeight = Math.max(0, windowHeight - Math.max(0, keyboardHeight));
  return Math.max(MIN_PANEL_HEIGHT, Math.round(freeHeight * MAX_PANEL_HEIGHT_RATIO));
}

/**
 * Keeps the height between the minimum and the tallest panel allowed. Invalid values fall back to the default.
 */
export function clampPanelHeight(height: number, maxHeight: number): number {
  const value = Number.isFinite(height) ? height : DEFAULT_PANEL_HEIGHT;
  return Math.round(Math.min(Math.max(value, MIN_PANEL_HEIGHT), Math.max(MIN_PANEL_HEIGHT, maxHeight)));
}

/**
 * Height after dragging the handle: moving the finger up (negative dy) makes the panel taller.
 */
export function dragPanelHeight(startHeight: number, dy: number, maxHeight: number): number {
  return clampPanelHeight(startHeight - dy, maxHeight);
}
