/** Tallest the action panel gets while the keyboard is closed. */
export const PANEL_MAX_HEIGHT = 340;

/** Shortest the action panel gets while the keyboard is open, so the text being written stays visible. */
export const KEYBOARD_PANEL_MIN_HEIGHT = 140;

/** Share of the screen above the keyboard used by the action panel; the rest shows the document. */
export const KEYBOARD_PANEL_SHARE = 0.4;

export const INPUT_MAX_HEIGHT = 140;

export const KEYBOARD_INPUT_MAX_HEIGHT = 88;

export interface PanelLayout {
  scrollMaxHeight: number;
  inputMaxHeight: number;
}

/**
 * Sizes the action panel. With the keyboard open the panel only takes part of the space left above it,
 * so the document keeps most of the screen while the user writes.
 */
export function getPanelLayout(windowHeight: number, keyboardHeight: number): PanelLayout {
  if (!(keyboardHeight > 0)) {
	return { scrollMaxHeight: PANEL_MAX_HEIGHT, inputMaxHeight: INPUT_MAX_HEIGHT };
  }
  const visibleHeight = Math.max(0, windowHeight - keyboardHeight);
  const scrollMaxHeight = Math.min(
	PANEL_MAX_HEIGHT,
	Math.max(KEYBOARD_PANEL_MIN_HEIGHT, Math.round(visibleHeight * KEYBOARD_PANEL_SHARE)),
  );
  return { scrollMaxHeight, inputMaxHeight: KEYBOARD_INPUT_MAX_HEIGHT };
}
