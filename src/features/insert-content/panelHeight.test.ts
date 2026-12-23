import {
  clampPanelHeight,
  DEFAULT_PANEL_HEIGHT,
  dragPanelHeight,
  getMaxPanelHeight,
  MIN_PANEL_HEIGHT,
} from './panelHeight';

describe('panelHeight', () => {
  it('should allow the full screen height when the keyboard is closed', () => {
	expect(getMaxPanelHeight(800, 0)).toBe(800);
  });

  it('should allow the full space above the keyboard when it is open', () => {
	expect(getMaxPanelHeight(800, 400)).toBe(400);
  });

  it('should never allow less than the minimum height', () => {
	expect(getMaxPanelHeight(100, 90)).toBe(MIN_PANEL_HEIGHT);
  });

  it('should keep the height inside the limits', () => {
	expect(clampPanelHeight(50, 600)).toBe(MIN_PANEL_HEIGHT);
	expect(clampPanelHeight(900, 600)).toBe(600);
	expect(clampPanelHeight(250.6, 600)).toBe(251);
  });

  it('should use the default height when the value is invalid', () => {
	expect(clampPanelHeight(Number.NaN, 600)).toBe(DEFAULT_PANEL_HEIGHT);
  });

  it('should grow the panel when the handle is dragged up and shrink it when dragged down', () => {
	expect(dragPanelHeight(300, -100, 600)).toBe(400);
	expect(dragPanelHeight(300, 100, 600)).toBe(200);
	expect(dragPanelHeight(300, -500, 600)).toBe(600);
	expect(dragPanelHeight(300, 500, 600)).toBe(MIN_PANEL_HEIGHT);
  });
});
