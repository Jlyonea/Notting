import { clampZoom, FIT_ZOOM, formatZoom, isFitZoom, MAX_ZOOM, MIN_ZOOM, stepZoom } from './zoom';

describe('clampZoom', () => {
  it('should keep the zoom when it is inside the limits', () => {
	expect(clampZoom(2)).toBe(2);
  });

  it('should keep the zoom when it is smaller than fit to width but above the minimum', () => {
	expect(clampZoom(0.5)).toBe(0.5);
  });

  it('should return the minimum when the zoom is below 20%', () => {
	expect(MIN_ZOOM).toBe(0.2);
	expect(clampZoom(0.1)).toBe(MIN_ZOOM);
  });

  it('should return the maximum when the zoom is above the limit', () => {
	expect(clampZoom(10)).toBe(MAX_ZOOM);
  });

  it('should return the fit zoom when the zoom is not a number', () => {
	expect(clampZoom(Number.NaN)).toBe(FIT_ZOOM);
  });
});

describe('stepZoom', () => {
  it('should stop at the fit zoom when zooming in from below it', () => {
	expect(stepZoom(0.9, 1.25)).toBe(FIT_ZOOM);
  });

  it('should stop at the fit zoom when zooming out from above it', () => {
	expect(stepZoom(1.1, 0.8)).toBe(FIT_ZOOM);
  });

  it('should go below the fit zoom when zooming out from it', () => {
	expect(stepZoom(FIT_ZOOM, 0.8)).toBeCloseTo(0.8);
  });

  it('should stay at the minimum when zooming out from it', () => {
	expect(stepZoom(MIN_ZOOM, 0.8)).toBe(MIN_ZOOM);
  });
});

describe('isFitZoom', () => {
  it('should return true when the zoom is the fit zoom', () => {
	expect(isFitZoom(1)).toBe(true);
  });

  it('should return false when the zoom is smaller than the fit zoom', () => {
	expect(isFitZoom(0.8)).toBe(false);
  });
});

describe('formatZoom', () => {
  it('should show a rounded percentage when the zoom has decimals', () => {
	expect(formatZoom(1.5625)).toBe('156%');
  });

  it('should show 100% when the page fits the width', () => {
	expect(formatZoom(1)).toBe('100%');
  });

  it('should show 20% when the zoom is at the minimum', () => {
	expect(formatZoom(MIN_ZOOM)).toBe('20%');
  });
});
