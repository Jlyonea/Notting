import {
  calculateOutputSize,
  clampImageWidthPercent,
  DEFAULT_IMAGE_WIDTH_PERCENT,
  fitWidthForTextBeside,
  MAX_IMAGE_WIDTH_PERCENT,
  MIN_IMAGE_WIDTH_PERCENT,
  resolveOutputExtension,
  rotateClockwise,
  toImageWidthRatio,
} from './imageSizing';

describe('rotateClockwise', () => {
  it('turns the image a quarter at a time and wraps around', () => {
	expect(rotateClockwise(0)).toBe(90);
	expect(rotateClockwise(90)).toBe(180);
	expect(rotateClockwise(180)).toBe(270);
	expect(rotateClockwise(270)).toBe(0);
  });
});

describe('calculateOutputSize', () => {
  it('keeps small images as they are', () => {
	expect(calculateOutputSize(800, 600, 0)).toEqual({ width: 800, height: 600 });
  });

  it('swaps width and height on a quarter turn', () => {
	expect(calculateOutputSize(800, 600, 90)).toEqual({ width: 600, height: 800 });
	expect(calculateOutputSize(800, 600, 270)).toEqual({ width: 600, height: 800 });
	expect(calculateOutputSize(800, 600, 180)).toEqual({ width: 800, height: 600 });
  });

  it('shrinks the longest side to the limit keeping the proportion', () => {
	expect(calculateOutputSize(4000, 3000, 0)).toEqual({ width: 1600, height: 1200 });
	expect(calculateOutputSize(4000, 3000, 90)).toEqual({ width: 1200, height: 1600 });
	expect(calculateOutputSize(1000, 500, 0, 400)).toEqual({ width: 400, height: 200 });
  });

  it('rejects invalid sizes', () => {
	expect(() => calculateOutputSize(0, 100, 0)).toThrow('positive');
	expect(() => calculateOutputSize(100, Number.NaN, 0)).toThrow('positive');
  });
});

describe('resolveOutputExtension', () => {
  it('keeps PNG and converts the other formats to JPEG', () => {
	expect(resolveOutputExtension('png')).toBe('png');
	expect(resolveOutputExtension('jpeg')).toBe('jpeg');
	expect(resolveOutputExtension('gif')).toBe('jpeg');
	expect(resolveOutputExtension('bmp')).toBe('jpeg');
  });
});

describe('clampImageWidthPercent', () => {
  it('rounds to a whole percent inside the limits', () => {
	expect(clampImageWidthPercent(42.4)).toBe(42);
	expect(clampImageWidthPercent(42.6)).toBe(43);
	expect(clampImageWidthPercent(2)).toBe(MIN_IMAGE_WIDTH_PERCENT);
	expect(clampImageWidthPercent(150)).toBe(MAX_IMAGE_WIDTH_PERCENT);
  });

  it('falls back to the default width when the value is not a number', () => {
	expect(clampImageWidthPercent(Number.NaN)).toBe(DEFAULT_IMAGE_WIDTH_PERCENT);
	expect(DEFAULT_IMAGE_WIDTH_PERCENT).toBe(50);
  });
});

describe('fitWidthForTextBeside', () => {
  it('should reduce a wide image so the text beside it has room', () => {
	expect(fitWidthForTextBeside(100)).toBe(40);
	expect(fitWidthForTextBeside(61)).toBe(40);
  });

  it('should keep the width when the image is already narrow', () => {
	expect(fitWidthForTextBeside(60)).toBe(60);
	expect(fitWidthForTextBeside(25)).toBe(25);
  });
});

describe('toImageWidthRatio', () => {
  it('converts the percent to a fraction that fits inside the page width', () => {
	expect(toImageWidthRatio(35)).toBeCloseTo(0.35);
	expect(toImageWidthRatio(100)).toBe(1);
	expect(toImageWidthRatio(0)).toBeCloseTo(0.1);
	expect(toImageWidthRatio(500)).toBe(1);
  });
});
