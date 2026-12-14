import { createContext, useContext } from 'react';

import type { Theme, ThemePreference } from './theme';
import { LIGHT_THEME } from './theme';

export interface ThemeContextValue {
  theme: Theme;
  preference: ThemePreference;
  cyclePreference: () => void;
}

export const ThemeContext = createContext<ThemeContextValue>({
  theme: LIGHT_THEME,
  preference: 'system',
  cyclePreference: () => undefined,
});

export function useTheme(): ThemeContextValue {
  return useContext(ThemeContext);
}
