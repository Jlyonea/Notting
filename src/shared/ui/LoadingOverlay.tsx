import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import { RADIUS, SPACING } from './theme';
import { useTheme } from './themeContext';

interface LoadingOverlayProps {
  message: string | null;
}

/**
 * Blocks the screen and tells the user what is happening while a long task runs.
 */
export function LoadingOverlay({ message }: LoadingOverlayProps) {
  const { theme } = useTheme();
  if (message === null) {
	return null;
  }
  return (
	<View style={[styles.overlay, { backgroundColor: theme.colors.backdrop }]} accessibilityLiveRegion="polite">
	  <View style={[styles.card, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
		<ActivityIndicator size="large" color={theme.colors.primary} />
		<Text style={[styles.message, { color: theme.colors.text }]}>{message}</Text>
	  </View>
	</View>
  );
}

const styles = StyleSheet.create({
  overlay: {
	...StyleSheet.absoluteFillObject,
	alignItems: 'center',
	justifyContent: 'center',
	zIndex: 10,
	elevation: 10,
  },
  card: {
	minWidth: 220,
	maxWidth: '80%',
	alignItems: 'center',
	gap: SPACING.md,
	paddingHorizontal: SPACING.xl,
	paddingVertical: SPACING.lg,
	borderRadius: RADIUS.lg,
	borderWidth: 1,
  },
  message: {
	fontSize: 15,
	fontWeight: '600',
	textAlign: 'center',
  },
});
