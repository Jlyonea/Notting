import {
  DEFAULT_SETTINGS,
  getOppositeScheme,
  parseSettings,
  resolveColorScheme,
  serializeSettings,
} from './appSettings';

describe('appSettings', () => {
  describe('resolveColorScheme', () => {
	it('should use the chosen scheme when the preference is not system', () => {
	  expect(resolveColorScheme('dark', 'light')).toBe('dark');
	  expect(resolveColorScheme('light', 'dark')).toBe('light');
	});

	it('should follow the phone when the preference is system', () => {
	  expect(resolveColorScheme('system', 'dark')).toBe('dark');
	  expect(resolveColorScheme('system', 'light')).toBe('light');
	});

	it('should use the light scheme when the phone scheme is unknown', () => {
	  expect(resolveColorScheme('system', null)).toBe('light');
	  expect(resolveColorScheme('system', 'unspecified')).toBe('light');
	});
  });

  it('should return the other scheme when toggling the theme', () => {
	expect(getOppositeScheme('dark')).toBe('light');
	expect(getOppositeScheme('light')).toBe('dark');
  });

  it('should switch a dark phone to light in one tap when the preference is system', () => {
	const shown = resolveColorScheme('system', 'dark');

	expect(resolveColorScheme(getOppositeScheme(shown), 'dark')).toBe('light');
  });

  describe('parseSettings', () => {
	it('should return the saved settings when the file was written by the app', () => {
	  const settings = { themePreference: 'dark' as const, hasSeenPermissionsIntro: true, hasDismissedTapHint: true };

	  expect(parseSettings(serializeSettings(settings))).toEqual(settings);
	});

	it('should keep the valid values and default the others when the file is from an older version', () => {
	  expect(parseSettings('{"themePreference":"light"}')).toEqual({
		themePreference: 'light',
		hasSeenPermissionsIntro: false,
		hasDismissedTapHint: false,
	  });
	});

	it('should return the defaults when the file is invalid', () => {
	  expect(parseSettings('{ not json')).toEqual(DEFAULT_SETTINGS);
	  expect(parseSettings('{"themePreference":"blue"}')).toEqual(DEFAULT_SETTINGS);
	  expect(parseSettings('null')).toEqual(DEFAULT_SETTINGS);
	});
  });
});
