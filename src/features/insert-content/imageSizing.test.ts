import {
  calculateOutputSize,
  IMAGE_SIZE_RATIOS,
  resolveOutputExtension,
  rotateClockwise,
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

describe('IMAGE_SIZE_RATIOS', () => {
  it('fits inside the page width', () => {
	Object.values(IMAGE_SIZE_RATIOS).forEach((ratio) => {
	  expect(ratio).toBeGreaterThan(0);
	  expect(ratio).toBeLessThanOrEqual(1);
	});
  });
});
