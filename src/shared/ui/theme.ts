export type ColorScheme = 'light' | 'dark';

/** "system" follows the phone setting. */
export type ThemePreference = 'system' | 'light' | 'dark';

export type StatusTone = 'success' | 'warning' | 'danger' | 'info';

export interface StatusColors {
  text: string;
  background: string;
  border: string;
}

export interface ThemeColors {
  background: string;
  surface: string;
  surfaceAlt: string;
  border: string;
  text: string;
  textSecondary: string;
  textMuted: string;
  primary: string;
  onPrimary: string;
  success: string;
  danger: string;
  onSolid: string;
  selection: string;
  onSelection: string;
  /** Area around the document pages; the pages themselves stay white like paper. */
  viewerBackground: string;
  backdrop: string;
  inputBackground: string;
  placeholder: string;
}

export interface Theme {
  scheme: ColorScheme;
  colors: ThemeColors;
  status: Record<StatusTone, StatusColors>;
}

export const SPACING = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24 } as const;
export const RADIUS = { sm: 6, md: 10, lg: 16, pill: 999 } as const;

export const LIGHT_THEME: Theme = {
  scheme: 'light',
  colors: {
	background: '#f5f7fa',
	surface: '#ffffff',
	surfaceAlt: '#eef2f6',
	border: '#d5dde5',
	text: '#1e3a5f',
	textSecondary: '#4a5568',
	textMuted: '#78909c',
	primary: '#1e88e5',
	onPrimary: '#ffffff',
	success: '#2e7d32',
	danger: '#d32f2f',
	onSolid: '#ffffff',
	selection: '#e3f2fd',
	onSelection: '#0d47a1',
	viewerBackground: '#e9ecef',
	backdrop: 'rgba(15, 23, 42, 0.45)',
	inputBackground: '#ffffff',
	placeholder: '#90a4ae',
  },
  status: {
	success: { text: '#1b5e20', background: '#e8f5e9', border: '#66bb6a' },
	warning: { text: '#7a5600', background: '#fff8e1', border: '#f9a825' },
	danger: { text: '#b71c1c', background: '#ffebee', border: '#e53935' },
	info: { text: '#37474f', background: '#eceff1', border: '#b0bec5' },
  },
};

export const DARK_THEME: Theme = {
  scheme: 'dark',
  colors: {
	background: '#0f1419',
	surface: '#1a2129',
	surfaceAlt: '#232c36',
	border: '#33404d',
	text: '#e6edf3',
	textSecondary: '#b6c2cf',
	textMuted: '#8796a5',
	primary: '#64b5f6',
	onPrimary: '#0b1a2a',
	success: '#43a047',
	danger: '#e53935',
	onSolid: '#ffffff',
	selection: '#173a5e',
	onSelection: '#bbdefb',
	viewerBackground: '#11161c',
	backdrop: 'rgba(0, 0, 0, 0.6)',
	inputBackground: '#11161c',
	placeholder: '#6b7a89',
  },
  status: {
	success: { text: '#a5d6a7', background: '#1b2e1f', border: '#66bb6a' },
	warning: { text: '#ffe082', background: '#33290f', border: '#f9a825' },
	danger: { text: '#ef9a9a', background: '#3a1a1c', border: '#e53935' },
	info: { text: '#cfd8dc', background: '#232c36', border: '#607d8b' },
  },
};

export function getTheme(scheme: ColorScheme): Theme {
  return scheme === 'dark' ? DARK_THEME : LIGHT_THEME;
}
