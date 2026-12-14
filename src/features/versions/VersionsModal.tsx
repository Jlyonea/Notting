import { FlatList, Modal, StyleSheet, Text, View } from 'react-native';

import { AppButton } from '../../shared/ui/AppButton';
import { IconButton } from '../../shared/ui/IconButton';
import { RADIUS, SPACING } from '../../shared/ui/theme';
import { useTheme } from '../../shared/ui/themeContext';
import { formatFileSize, formatUpdatedAt } from '../document-library/documentDetails';
import type { DocumentVersion, LibraryDocument } from '../document-library/libraryIndex';
import { MAX_DOCUMENT_VERSIONS } from '../document-library/libraryIndex';

interface VersionsModalProps {
  visible: boolean;
  document: LibraryDocument | null;
  isBusy: boolean;
  onRestore: (version: DocumentVersion) => void;
  onClose: () => void;
}

export function VersionsModal({ visible, document, isBusy, onRestore, onClose }: VersionsModalProps) {
  const { theme } = useTheme();
  const { colors, status } = theme;
  const versions = document?.versions ?? [];

  return (
	<Modal visible={visible} animationType="slide" onRequestClose={onClose}>
	  <View style={[styles.container, { backgroundColor: colors.background }]}>
		<View style={[styles.header, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}>
		  <View style={styles.headerText}>
			<Text style={[styles.title, { color: colors.text }]}>🕘 Versões</Text>
			<Text style={[styles.subtitle, { color: colors.textMuted }]} numberOfLines={1}>
			  {document?.name ?? ''}
			</Text>
		  </View>
		  <IconButton icon="✖" accessibilityLabel="Fechar versões" disabled={isBusy} onPress={onClose} />
		</View>

		{document ? (
		  <View style={[styles.card, styles.currentCard, { backgroundColor: status.success.background, borderColor: status.success.border }]}>
			<Text style={[styles.cardTitle, { color: status.success.text }]}>✅ Versão atual salva</Text>
			<Text style={[styles.cardDetails, { color: status.success.text }]}>
			  {formatUpdatedAt(document.updatedAt)} · {formatFileSize(document.size)}
			</Text>
		  </View>
		) : null}

		<FlatList
		  data={versions}
		  keyExtractor={(version) => version.fileName}
		  contentContainerStyle={styles.list}
		  ListHeaderComponent={
			<Text style={[styles.sectionTitle, { color: colors.textMuted }]}>
			  Versões anteriores (até {MAX_DOCUMENT_VERSIONS})
			</Text>
		  }
		  ListEmptyComponent={
			<View style={[styles.card, { backgroundColor: status.info.background, borderColor: status.info.border }]}>
			  <Text style={[styles.cardDetails, { color: status.info.text }]}>
				ℹ️ Ainda não há versões anteriores. Cada vez que você salva, a versão que estava antes fica guardada aqui.
			  </Text>
			</View>
		  }
		  renderItem={({ item, index }) => (
			<View style={[styles.card, styles.versionCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
			  <View style={styles.versionText}>
				<Text style={[styles.cardTitle, { color: colors.text }]}>
				  {index === 0 ? '🕘 Versão anterior' : `🕘 Versão ${versions.length - index}`}
				</Text>
				<Text style={[styles.cardDetails, { color: colors.textSecondary }]}>
				  Salva em {formatUpdatedAt(item.savedAt)} · {formatFileSize(item.size)}
				</Text>
			  </View>
			  <AppButton label="Restaurar" icon="↺" variant="neutral" compact disabled={isBusy} onPress={() => onRestore(item)} />
			</View>
		  )}
		/>
	  </View>
	</Modal>
  );
}

const styles = StyleSheet.create({
  container: {
	flex: 1,
  },
  header: {
	flexDirection: 'row',
	alignItems: 'center',
	gap: SPACING.md,
	padding: SPACING.md,
	borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerText: {
	flex: 1,
  },
  title: {
	fontSize: 20,
	fontWeight: '700',
  },
  subtitle: {
	fontSize: 13,
  },
  list: {
	padding: SPACING.md,
	gap: SPACING.sm,
  },
  sectionTitle: {
	fontSize: 12,
	fontWeight: '700',
	textTransform: 'uppercase',
	letterSpacing: 0.5,
	marginBottom: SPACING.xs,
  },
  card: {
	padding: SPACING.md,
	borderWidth: 1,
	borderRadius: RADIUS.md,
	gap: 2,
  },
  currentCard: {
	marginHorizontal: SPACING.md,
	marginTop: SPACING.md,
  },
  versionCard: {
	flexDirection: 'row',
	alignItems: 'center',
	gap: SPACING.md,
  },
  versionText: {
	flex: 1,
	gap: 2,
  },
  cardTitle: {
	fontSize: 15,
	fontWeight: '700',
  },
  cardDetails: {
	fontSize: 13,
  },
});
