import type { ColorScheme, ThemePreference } from '../../shared/ui/theme';

export interface AppSettings {
  themePreference: ThemePreference;
  /** True once the welcome screen that asks for the permissions was shown. */
  hasSeenPermissionsIntro: boolean;
}

export const DEFAULT_SETTINGS: AppSettings = { themePreference: 'system', hasSeenPermissionsIntro: false };

const THEME_PREFERENCE_ORDER: ThemePreference[] = ['system', 'light', 'dark'];

export const THEME_PREFERENCE_LABELS: Record<ThemePreference, { icon: string; label: string }> = {
  system: { icon: '🌗', label: 'Tema: automático' },
  light: { icon: '☀️', label: 'Tema: claro' },
  dark: { icon: '🌙', label: 'Tema: escuro' },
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

export function getNextThemePreference(preference: ThemePreference): ThemePreference {
  const index = THEME_PREFERENCE_ORDER.indexOf(preference);
  return THEME_PREFERENCE_ORDER[(index + 1) % THEME_PREFERENCE_ORDER.length];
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
	const { themePreference, hasSeenPermissionsIntro } = parsed as Record<string, unknown>;
	return {
	  themePreference: THEME_PREFERENCE_ORDER.includes(themePreference as ThemePreference)
		? (themePreference as ThemePreference)
		: DEFAULT_SETTINGS.themePreference,
	  hasSeenPermissionsIntro: hasSeenPermissionsIntro === true,
	};
  } catch {
	return DEFAULT_SETTINGS;
  }
}

export function serializeSettings(settings: AppSettings): string {
  return JSON.stringify(settings, null, 2);
}
