import * as SplashScreen from 'expo-splash-screen';
import * as SystemUI from 'expo-system-ui';
import type { ReactNode } from 'react';
import { useEffect, useMemo, useState } from 'react';
import { useColorScheme } from 'react-native';

import { getTheme } from '../../shared/ui/theme';
import type { ThemePreference } from '../../shared/ui/theme';
import type { ThemeContextValue } from '../../shared/ui/themeContext';
import { ThemeContext } from '../../shared/ui/themeContext';
import { getNextThemePreference, resolveColorScheme } from './appSettings';
import { readSettings, updateSettings } from './settingsStorage';

// Keeps the splash screen until the saved theme is known, so the app does not flash the wrong colors.
SplashScreen.preventAutoHideAsync().catch(() => undefined);

interface ThemeProviderProps {
  children: ReactNode;
}

export function ThemeProvider({ children }: ThemeProviderProps) {
  const systemScheme = useColorScheme();
  const [preference, setPreference] = useState<ThemePreference>('system');
  const [isLoaded, setIsLoaded] = useState(false);

  useEffect(() => {
	readSettings()
	  .then((settings) => setPreference(settings.themePreference))
	  .catch((error: unknown) => console.warn('Could not read the settings.', error))
	  .finally(() => setIsLoaded(true));
  }, []);

  const theme = getTheme(resolveColorScheme(preference, systemScheme));

  useEffect(() => {
	SystemUI.setBackgroundColorAsync(theme.colors.background).catch(() => undefined);
  }, [theme]);

  useEffect(() => {
	if (isLoaded) {
	  SplashScreen.hideAsync().catch(() => undefined);
	}
  }, [isLoaded]);

  const value = useMemo<ThemeContextValue>(
	() => ({
	  theme,
	  preference,
	  cyclePreference: () => {
		const next = getNextThemePreference(preference);
		setPreference(next);
		updateSettings({ themePreference: next }).catch((error: unknown) =>
		  console.warn('Could not save the settings.', error),
		);
	  },
	}),
	[theme, preference],
  );

  return <ThemeContext.Provider value={value}>{isLoaded ? children : null}</ThemeContext.Provider>;
}
