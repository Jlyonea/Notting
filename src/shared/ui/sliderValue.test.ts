import { positionToValue, snapToStep, valueToFraction } from './sliderValue';

describe('snapToStep', () => {
  it('should round to the nearest step when the value is between steps', () => {
	expect(snapToStep(42.4, 10, 100, 1)).toBe(42);
	expect(snapToStep(47, 10, 100, 5)).toBe(45);
	expect(snapToStep(48, 10, 100, 5)).toBe(50);
  });

  it('should keep the value inside the limits when it is out of range', () => {
	expect(snapToStep(-5, 10, 100, 1)).toBe(10);
	expect(snapToStep(130, 10, 100, 1)).toBe(100);
  });

  it('should remove floating point noise when the step is a fraction', () => {
	expect(snapToStep(0.3, 0, 1, 0.1)).toBe(0.3);
  });

  it('should return the minimum when the value is not a number', () => {
	expect(snapToStep(Number.NaN, 10, 100, 1)).toBe(10);
  });

  it('should throw when the step is not positive', () => {
	expect(() => snapToStep(50, 0, 100, 0)).toThrow('positive');
  });
});

describe('positionToValue', () => {
  it('should map the track ends to the limits when the position is at the start or the end', () => {
	expect(positionToValue(0, 200, 10, 100)).toBe(10);
	expect(positionToValue(200, 200, 10, 100)).toBe(100);
  });

  it('should map the middle of the track to the middle value when the position is half the width', () => {
	expect(positionToValue(100, 200, 10, 100)).toBe(55);
  });

  it('should clamp the value when the finger goes past the track', () => {
	expect(positionToValue(-40, 200, 10, 100)).toBe(10);
	expect(positionToValue(260, 200, 10, 100)).toBe(100);
  });

  it('should return the minimum when the track has no width yet', () => {
	expect(positionToValue(50, 0, 10, 100)).toBe(10);
  });
});

describe('valueToFraction', () => {
  it('should return the filled fraction of the track when the value is inside the limits', () => {
	expect(valueToFraction(10, 10, 100)).toBe(0);
	expect(valueToFraction(55, 10, 100)).toBe(0.5);
	expect(valueToFraction(100, 10, 100)).toBe(1);
  });

  it('should return zero when the limits are invalid', () => {
	expect(valueToFraction(50, 100, 100)).toBe(0);
  });
});
