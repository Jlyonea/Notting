/** Fraction of the width the finger must travel to the right to close. */
export const SWIPE_DISMISS_FRACTION = 0.35;
/** Speed (points per millisecond) of a quick flick to the right that closes even when short. */
export const SWIPE_DISMISS_VELOCITY = 0.6;

/**
 * True when a swipe to the right went far enough, or was fast enough, to close the item.
 */
export function shouldDismissSwipe(dx: number, vx: number, width: number): boolean {
  if (!(dx > 0)) {
	return false;
  }
  const distance = width > 0 ? width * SWIPE_DISMISS_FRACTION : 120;
  return dx >= distance || vx >= SWIPE_DISMISS_VELOCITY;
}
