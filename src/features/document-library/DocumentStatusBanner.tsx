import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Dismissible } from '../../shared/ui/Dismissible';
import { RADIUS, SPACING } from '../../shared/ui/theme';
import { useTheme } from '../../shared/ui/themeContext';
import type { StatusMessage } from './documentStatus';

interface DocumentStatusBannerProps {
  messages: StatusMessage[];
}

function getMessageKey(message: StatusMessage): string {
  return `${message.tone}-${message.text}`;
}

/**
 * Status messages under the toolbar. A closed message comes back only when its text changes (e.g. a new save time).
 */
export function DocumentStatusBanner({ messages }: DocumentStatusBannerProps) {
  const { theme } = useTheme();
  const [dismissedKeys, setDismissedKeys] = useState<string[]>([]);
  const visibleMessages = messages.filter((message) => !dismissedKeys.includes(getMessageKey(message)));
  if (visibleMessages.length === 0) {
	return null;
  }
  return (
	<View style={[styles.container, { backgroundColor: theme.colors.surface, borderBottomColor: theme.colors.border }]}>
	  {visibleMessages.map((message) => {
		const colors = theme.status[message.tone];
		const key = getMessageKey(message);
		return (
		  <Dismissible
			key={key}
			closeColor={colors.text}
			onDismiss={() => setDismissedKeys((current) => [...current, key])}
			style={[styles.message, { backgroundColor: colors.background, borderLeftColor: colors.border }]}
		  >
			<Text style={styles.icon}>{message.icon}</Text>
			<Text style={[styles.text, { color: colors.text }]}>{message.text}</Text>
		  </Dismissible>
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
