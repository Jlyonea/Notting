import { createContext, useContext } from 'react';

import type { Theme } from './theme';
import { LIGHT_THEME } from './theme';

export interface ThemeContextValue {
  theme: Theme;
  /** Switches between the light and the dark theme and remembers the choice. */
  toggleScheme: () => void;
}

export const ThemeContext = createContext<ThemeContextValue>({
  theme: LIGHT_THEME,
  toggleScheme: () => undefined,
});

export function useTheme(): ThemeContextValue {
  return useContext(ThemeContext);
}
