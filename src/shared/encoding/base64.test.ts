import { base64ToBytes } from './base64';

describe('base64ToBytes', () => {
  it('should return the original bytes when the input is valid base64', () => {
	expect(base64ToBytes('AAH/gA==')).toEqual(new Uint8Array([0, 1, 255, 128]));
  });

  it('should return no bytes when the input is empty', () => {
	expect(base64ToBytes('')).toEqual(new Uint8Array());
  });
});
