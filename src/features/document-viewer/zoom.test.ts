import { clampZoom, formatZoom, MAX_ZOOM, MIN_ZOOM } from './zoom';

describe('clampZoom', () => {
  it('should keep the zoom when it is inside the limits', () => {
	expect(clampZoom(2)).toBe(2);
  });

  it('should return the minimum when the zoom is below fit to width', () => {
	expect(clampZoom(0.5)).toBe(MIN_ZOOM);
  });

  it('should return the maximum when the zoom is above the limit', () => {
	expect(clampZoom(10)).toBe(MAX_ZOOM);
  });

  it('should return the minimum when the zoom is not a number', () => {
	expect(clampZoom(Number.NaN)).toBe(MIN_ZOOM);
  });
});

describe('formatZoom', () => {
  it('should show a rounded percentage when the zoom has decimals', () => {
	expect(formatZoom(1.5625)).toBe('156%');
  });

  it('should show 100% when the page fits the width', () => {
	expect(formatZoom(1)).toBe('100%');
  });
});
