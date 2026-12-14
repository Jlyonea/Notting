import { StyleSheet, Text, View } from 'react-native';

import { AppButton } from '../../shared/ui/AppButton';
import { IconButton } from '../../shared/ui/IconButton';
import { RADIUS, SPACING } from '../../shared/ui/theme';
import { useTheme } from '../../shared/ui/themeContext';
import { THEME_PREFERENCE_LABELS } from '../settings/appSettings';
import { DocumentList } from './DocumentList';
import type { LibraryDocument } from './libraryIndex';
import { countDocumentsWithRecovery } from './libraryIndex';

interface LibraryScreenProps {
  documents: LibraryDocument[];
  isBusy: boolean;
  onUpload: () => void;
  onOpen: (document: LibraryDocument) => void;
  onOpenRecovery: (document: LibraryDocument) => void;
  onTogglePinned: (document: LibraryDocument) => void;
  onDiscardRecovery: (document: LibraryDocument) => void;
  onDelete: (document: LibraryDocument) => void;
}

export function LibraryScreen({
  documents,
  isBusy,
  onUpload,
  onOpen,
  onOpenRecovery,
  onTogglePinned,
  onDiscardRecovery,
  onDelete,
}: LibraryScreenProps) {
  const { theme, preference, cyclePreference } = useTheme();
  const { colors, status } = theme;
  const themeLabel = THEME_PREFERENCE_LABELS[preference];
  const recoveryCount = countDocumentsWithRecovery(documents);
  return (
	<View style={styles.container}>
	  <View style={styles.topBar}>
		<IconButton icon={themeLabel.icon} accessibilityLabel={`${themeLabel.label}. Toque para trocar`} onPress={cyclePreference} />
	  </View>
	  <View style={styles.header}>
		<Text style={[styles.title, { color: colors.text }]}>📝 Notting</Text>
		<Text style={[styles.subtitle, { color: colors.textSecondary }]}>
		  Envie um documento Word (.docx), toque no ponto desejado e insira anotações e imagens.
		</Text>
		<AppButton label="Enviar documento Word" icon="📤" disabled={isBusy} style={styles.uploadButton} onPress={onUpload} />
	  </View>
	  {recoveryCount > 0 && (
		<View style={[styles.recoveryNotice, { borderLeftColor: status.warning.border, backgroundColor: status.warning.background }]}>
		  <Text style={[styles.recoveryNoticeText, { color: status.warning.text }]}>
			⚠️ O app foi fechado com alterações não salvas em{' '}
			{recoveryCount === 1 ? '1 documento' : `${recoveryCount} documentos`}. As cópias aparecem em amarelo
			abaixo da versão anterior: abra para revisar e salvar, ou descarte.
		  </Text>
		</View>
	  )}
	  <Text style={[styles.sectionTitle, { color: colors.textMuted }]}>Meus documentos</Text>
	  <View style={styles.list}>
		<DocumentList
		  documents={documents}
		  isBusy={isBusy}
		  onOpen={onOpen}
		  onOpenRecovery={onOpenRecovery}
		  onTogglePinned={onTogglePinned}
		  onDiscardRecovery={onDiscardRecovery}
		  onDelete={onDelete}
		/>
	  </View>
	</View>
  );
}

const styles = StyleSheet.create({
  container: {
	flex: 1,
  },
  topBar: {
	flexDirection: 'row',
	justifyContent: 'flex-end',
	paddingHorizontal: SPACING.md,
	paddingTop: SPACING.sm,
  },
  header: {
	alignItems: 'center',
	paddingHorizontal: SPACING.xl,
	paddingBottom: SPACING.xl,
	gap: SPACING.md,
  },
  title: {
	fontSize: 32,
	fontWeight: '800',
  },
  subtitle: {
	fontSize: 16,
	textAlign: 'center',
  },
  uploadButton: {
	alignSelf: 'stretch',
  },
  recoveryNotice: {
	marginHorizontal: SPACING.md,
	marginBottom: SPACING.md,
	padding: SPACING.sm + 2,
	borderRadius: RADIUS.md,
	borderLeftWidth: 4,
  },
  recoveryNoticeText: {
	fontSize: 13,
	fontWeight: '600',
  },
  sectionTitle: {
	paddingHorizontal: SPACING.md,
	fontSize: 13,
	fontWeight: '700',
	textTransform: 'uppercase',
	letterSpacing: 0.5,
  },
  list: {
	flex: 1,
  },
});
