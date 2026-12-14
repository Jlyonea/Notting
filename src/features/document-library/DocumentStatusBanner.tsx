import { StyleSheet, Text, View } from 'react-native';

import type { StatusMessage } from './documentStatus';
import { STATUS_COLORS } from './documentStatus';

interface DocumentStatusBannerProps {
  messages: StatusMessage[];
}

export function DocumentStatusBanner({ messages }: DocumentStatusBannerProps) {
  return (
	<View style={styles.container}>
	  {messages.map((message) => {
		const colors = STATUS_COLORS[message.tone];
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
	paddingHorizontal: 12,
	paddingVertical: 6,
	gap: 4,
	backgroundColor: '#ffffff',
	borderBottomWidth: StyleSheet.hairlineWidth,
	borderBottomColor: '#cfd8dc',
  },
  message: {
	flexDirection: 'row',
	alignItems: 'center',
	gap: 6,
	paddingHorizontal: 8,
	paddingVertical: 4,
	borderRadius: 6,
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
