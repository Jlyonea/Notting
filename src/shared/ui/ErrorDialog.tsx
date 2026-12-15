import { useEffect, useState } from 'react';
import { Linking, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import type { FriendlyError } from '../errors/friendlyError';
import { AppButton } from './AppButton';
import { RADIUS, SPACING } from './theme';
import { useTheme } from './themeContext';

export interface ShownError extends FriendlyError {
  title: string;
}

interface ErrorDialogProps {
  error: ShownError | null;
  onClose: () => void;
}

/**
 * Red error card with a plain explanation, an optional "Open settings" button and the technical details on demand.
 */
export function ErrorDialog({ error, onClose }: ErrorDialogProps) {
  const { theme } = useTheme();
  const { colors, status } = theme;
  const [isShowingDetails, setIsShowingDetails] = useState(false);

  useEffect(() => {
	setIsShowingDetails(false);
  }, [error]);

  const handleOpenSettings = () => {
	onClose();
	Linking.openSettings().catch((settingsError: unknown) =>
	  console.warn('Could not open the app settings.', settingsError),
	);
  };

  return (
	<Modal visible={error !== null} transparent animationType="fade" statusBarTranslucent onRequestClose={onClose}>
	  <View style={[styles.backdrop, { backgroundColor: colors.backdrop }]}>
		{error ? (
		  <View
			style={[styles.card, { backgroundColor: colors.surface, borderColor: status.danger.border }]}
			accessibilityRole="alert"
		  >
			<View style={[styles.header, { backgroundColor: status.danger.background }]}>
			  <Text style={styles.icon}>{error.icon}</Text>
			  <Text style={[styles.title, { color: status.danger.text }]}>{error.title}</Text>
			</View>

			<ScrollView style={styles.body} contentContainerStyle={styles.bodyContent}>
			  <Text style={[styles.message, { color: colors.text }]}>{error.message}</Text>

			  <Pressable
				accessibilityRole="button"
				onPress={() => setIsShowingDetails((value) => !value)}
				style={styles.detailsToggle}
			  >
				<Text style={[styles.detailsToggleText, { color: colors.textMuted }]}>
				  {isShowingDetails ? '▾ Ocultar detalhes técnicos' : '▸ Ver detalhes técnicos'}
				</Text>
			  </Pressable>
			  {isShowingDetails ? (
				<Text
				  selectable
				  style={[styles.details, { color: colors.textSecondary, backgroundColor: colors.surfaceAlt }]}
				>
				  {error.technicalDetails}
				</Text>
			  ) : null}
			</ScrollView>

			<View style={styles.footer}>
			  {error.action === 'openSettings' ? (
				<AppButton label="Abrir configurações" icon="⚙️" variant="primary" onPress={handleOpenSettings} />
			  ) : null}
			  <AppButton
				label="Entendi"
				variant={error.action === 'openSettings' ? 'neutral' : 'primary'}
				onPress={onClose}
			  />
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
  },
  header: {
	alignItems: 'center',
	gap: SPACING.sm,
	paddingHorizontal: SPACING.lg,
	paddingVertical: SPACING.lg,
  },
  icon: {
	fontSize: 40,
  },
  title: {
	fontSize: 18,
	fontWeight: '700',
	textAlign: 'center',
  },
  body: {
	flexGrow: 0,
  },
  bodyContent: {
	paddingHorizontal: SPACING.lg,
	paddingTop: SPACING.lg,
	gap: SPACING.sm,
  },
  message: {
	fontSize: 15,
	lineHeight: 22,
  },
  detailsToggle: {
	paddingVertical: SPACING.xs,
  },
  detailsToggleText: {
	fontSize: 13,
	fontWeight: '600',
  },
  details: {
	fontSize: 12,
	padding: SPACING.sm,
	borderRadius: RADIUS.sm,
  },
  footer: {
	gap: SPACING.sm,
	padding: SPACING.lg,
  },
});
