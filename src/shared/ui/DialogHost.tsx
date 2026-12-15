import { useEffect, useState } from 'react';
import { Modal, ScrollView, StyleSheet, Text, View } from 'react-native';

import { AppButton } from './AppButton';
import type { DialogRequest } from './dialogRequests';
import { registerDialogHost } from './dialogRequests';
import { RADIUS, SPACING } from './theme';
import { useTheme } from './themeContext';

/**
 * Shows the dialogs requested with showDialog: a card with a colored header (green, yellow, red or gray),
 * the document name and large buttons, instead of the plain system alert.
 */
export function DialogHost() {
  const { theme } = useTheme();
  const { colors, status } = theme;
  const [request, setRequest] = useState<DialogRequest | null>(null);

  useEffect(() => registerDialogHost(setRequest), []);

  const options = request?.options ?? null;
  const tone = status[options?.tone ?? 'info'];

  return (
	<Modal
	  visible={request !== null}
	  transparent
	  animationType="fade"
	  statusBarTranslucent
	  onRequestClose={() => {
		if (request) {
		  request.resolve(request.options.cancelValue);
		}
	  }}
	>
	  <View style={[styles.backdrop, { backgroundColor: colors.backdrop }]}>
		{request && options ? (
		  <View style={[styles.card, { backgroundColor: colors.surface, borderColor: tone.border }]} accessibilityRole="alert">
			<View style={[styles.header, { backgroundColor: tone.background, borderBottomColor: tone.border }]}>
			  <View style={[styles.iconBadge, { backgroundColor: colors.surface, borderColor: tone.border }]}>
				<Text style={styles.icon}>{options.icon}</Text>
			  </View>
			  <Text style={[styles.title, { color: tone.text }]}>{options.title}</Text>
			</View>

			<ScrollView style={styles.body} contentContainerStyle={styles.bodyContent}>
			  {options.subject ? (
				<View style={[styles.subject, { backgroundColor: colors.surfaceAlt, borderColor: colors.border }]}>
				  <Text style={[styles.subjectText, { color: colors.text }]} numberOfLines={2}>
					📄 {options.subject}
				  </Text>
				</View>
			  ) : null}
			  <Text style={[styles.message, { color: colors.textSecondary }]}>{options.message}</Text>
			</ScrollView>

			<View style={styles.footer}>
			  {options.buttons.map((button) => (
				<AppButton
				  key={`${button.label}-${String(button.value)}`}
				  label={button.label}
				  icon={button.icon}
				  variant={button.variant}
				  onPress={() => request.resolve(button.value)}
				/>
			  ))}
			</View>
		  </View>
		) : null}
	  </View>
	</Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
	flex: 1,
	alignItems: 'center',
	justifyContent: 'center',
	padding: SPACING.xl,
  },
  card: {
	width: '100%',
	maxWidth: 420,
	maxHeight: '85%',
	borderRadius: RADIUS.lg,
	borderWidth: 1,
	overflow: 'hidden',
	elevation: 8,
	shadowColor: '#000000',
	shadowOpacity: 0.25,
	shadowRadius: 12,
	shadowOffset: { width: 0, height: 4 },
  },
  header: {
	alignItems: 'center',
	gap: SPACING.sm,
	paddingHorizontal: SPACING.lg,
	paddingVertical: SPACING.lg,
	borderBottomWidth: 1,
  },
  iconBadge: {
	width: 64,
	height: 64,
	borderRadius: RADIUS.pill,
	borderWidth: 2,
	alignItems: 'center',
	justifyContent: 'center',
  },
  icon: {
	fontSize: 30,
  },
  title: {
	fontSize: 18,
	fontWeight: '800',
	textAlign: 'center',
  },
  body: {
	flexGrow: 0,
  },
  bodyContent: {
	paddingHorizontal: SPACING.lg,
	paddingTop: SPACING.lg,
	gap: SPACING.md,
  },
  subject: {
	alignSelf: 'center',
	maxWidth: '100%',
	paddingHorizontal: SPACING.md,
	paddingVertical: SPACING.xs + 2,
	borderRadius: RADIUS.pill,
	borderWidth: 1,
  },
  subjectText: {
	fontSize: 14,
	fontWeight: '700',
	textAlign: 'center',
  },
  message: {
	fontSize: 15,
	lineHeight: 22,
	textAlign: 'center',
  },
  footer: {
	gap: SPACING.sm,
	padding: SPACING.lg,
  },
});
