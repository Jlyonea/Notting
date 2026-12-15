import type { ColorScheme, ThemePreference } from '../../shared/ui/theme';

export interface AppSettings {
  themePreference: ThemePreference;
  /** True once the welcome screen that asks for the permissions was shown. */
  hasSeenPermissionsIntro: boolean;
  /** True once the user closed the "tap an empty line" hint of the editor. */
  hasDismissedTapHint: boolean;
}

export const DEFAULT_SETTINGS: AppSettings = {
  themePreference: 'system',
  hasSeenPermissionsIntro: false,
  hasDismissedTapHint: false,
};

const THEME_PREFERENCES: ThemePreference[] = ['system', 'light', 'dark'];

/** The button shows the theme it switches to, so one tap always changes the colors. */
export const THEME_TOGGLE_LABELS: Record<ColorScheme, { icon: string; label: string }> = {
  dark: { icon: '☀️', label: 'Mudar para o tema claro' },
  light: { icon: '🌙', label: 'Mudar para o tema escuro' },
};

/**
 * Resolves the color scheme to use. The system value may be null or "unspecified" on some devices.
 */
export function resolveColorScheme(preference: ThemePreference, systemScheme: string | null | undefined): ColorScheme {
  if (preference !== 'system') {
	return preference;
  }
  return systemScheme === 'dark' ? 'dark' : 'light';
}

/**
 * Scheme chosen by the theme button: always the opposite of what is on the screen, never "system",
 * because "system" may keep the same colors and the tap would seem to do nothing.
 */
export function getOppositeScheme(scheme: ColorScheme): ColorScheme {
  return scheme === 'dark' ? 'light' : 'dark';
}

/**
 * Reads the settings file content, falling back to the defaults for missing or invalid values.
 */
export function parseSettings(json: string): AppSettings {
  try {
	const parsed: unknown = JSON.parse(json);
	if (typeof parsed !== 'object' || parsed === null) {
	  return DEFAULT_SETTINGS;
	}
	const { themePreference, hasSeenPermissionsIntro, hasDismissedTapHint } = parsed as Record<string, unknown>;
	return {
	  themePreference: THEME_PREFERENCES.includes(themePreference as ThemePreference)
		? (themePreference as ThemePreference)
		: DEFAULT_SETTINGS.themePreference,
	  hasSeenPermissionsIntro: hasSeenPermissionsIntro === true,
	  hasDismissedTapHint: hasDismissedTapHint === true,
	};
  } catch {
	return DEFAULT_SETTINGS;
  }
}

export function serializeSettings(settings: AppSettings): string {
  return JSON.stringify(settings, null, 2);
}
