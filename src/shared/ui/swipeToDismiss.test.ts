import { shouldDismissSwipe } from './swipeToDismiss';

describe('shouldDismissSwipe', () => {
  it('should close when the swipe to the right passes a third of the width', () => {
	expect(shouldDismissSwipe(150, 0.1, 400)).toBe(true);
  });

  it('should spring back when the swipe is short and slow', () => {
	expect(shouldDismissSwipe(60, 0.2, 400)).toBe(false);
  });

  it('should close when a short swipe is a quick flick', () => {
	expect(shouldDismissSwipe(40, 1.2, 400)).toBe(true);
  });

  it('should never close when the finger moves to the left', () => {
	expect(shouldDismissSwipe(-200, -2, 400)).toBe(false);
	expect(shouldDismissSwipe(0, 2, 400)).toBe(false);
  });

  it('should use a fixed distance when the width is not measured yet', () => {
	expect(shouldDismissSwipe(119, 0, 0)).toBe(false);
	expect(shouldDismissSwipe(120, 0, 0)).toBe(true);
  });
});
