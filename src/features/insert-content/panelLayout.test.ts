import {
  getPanelLayout,
  INPUT_MAX_HEIGHT,
  KEYBOARD_INPUT_MAX_HEIGHT,
  KEYBOARD_PANEL_MIN_HEIGHT,
  PANEL_MAX_HEIGHT,
} from './panelLayout';

describe('getPanelLayout', () => {
  it('uses the full panel height while the keyboard is closed', () => {
	expect(getPanelLayout(800, 0)).toEqual({ scrollMaxHeight: PANEL_MAX_HEIGHT, inputMaxHeight: INPUT_MAX_HEIGHT });
  });

  it('treats an invalid keyboard height as closed', () => {
	expect(getPanelLayout(800, Number.NaN).scrollMaxHeight).toBe(PANEL_MAX_HEIGHT);
  });

  it('takes only part of the space above the keyboard', () => {
	expect(getPanelLayout(800, 300)).toEqual({ scrollMaxHeight: 200, inputMaxHeight: KEYBOARD_INPUT_MAX_HEIGHT });
  });

  it('keeps a minimum height on short screens', () => {
	expect(getPanelLayout(500, 350).scrollMaxHeight).toBe(KEYBOARD_PANEL_MIN_HEIGHT);
	expect(getPanelLayout(300, 400).scrollMaxHeight).toBe(KEYBOARD_PANEL_MIN_HEIGHT);
  });

  it('never grows past the closed panel height', () => {
	expect(getPanelLayout(2000, 100).scrollMaxHeight).toBe(PANEL_MAX_HEIGHT);
  });
});
