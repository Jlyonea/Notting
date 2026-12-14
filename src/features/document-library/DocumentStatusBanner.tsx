import { StyleSheet, Text, View } from 'react-native';

import { RADIUS, SPACING } from '../../shared/ui/theme';
import { useTheme } from '../../shared/ui/themeContext';
import type { StatusMessage } from './documentStatus';

interface DocumentStatusBannerProps {
  messages: StatusMessage[];
}

export function DocumentStatusBanner({ messages }: DocumentStatusBannerProps) {
  const { theme } = useTheme();
  return (
	<View style={[styles.container, { backgroundColor: theme.colors.surface, borderBottomColor: theme.colors.border }]}>
	  {messages.map((message) => {
		const colors = theme.status[message.tone];
		return (
		  <View
			key={`${message.tone}-${message.text}`}
			style={[styles.message, { backgroundColor: colors.background, borderLeftColor: colors.border }]}
		  >
			<Text style={styles.icon}>{message.icon}</Text>
			<Text style={[styles.text, { color: colors.text }]}>{message.text}</Text>
		  </View>
		);
	  })}
	</View>
  );
}

const styles = StyleSheet.create({
  container: {
	paddingHorizontal: SPACING.md,
	paddingVertical: 6,
	gap: SPACING.xs,
	borderBottomWidth: StyleSheet.hairlineWidth,
  },
  message: {
	flexDirection: 'row',
	alignItems: 'center',
	gap: 6,
	paddingHorizontal: SPACING.sm,
	paddingVertical: SPACING.xs,
	borderRadius: RADIUS.sm,
	borderLeftWidth: 4,
  },
  icon: {
	fontSize: 14,
  },
  text: {
	flex: 1,
	fontSize: 13,
	fontWeight: '500',
  },
});
