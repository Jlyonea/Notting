import { Modal, StyleSheet, Text, View } from 'react-native';

import { AppButton } from '../../shared/ui/AppButton';
import { IconButton } from '../../shared/ui/IconButton';
import { LoadingOverlay } from '../../shared/ui/LoadingOverlay';
import { SPACING } from '../../shared/ui/theme';
import { useTheme } from '../../shared/ui/themeContext';
import { DocumentList } from './DocumentList';
import type { DocumentSource } from './documentStatus';
import type { LibraryDocument } from './libraryIndex';

interface DocumentLibraryModalProps {
  visible: boolean;
  documents: LibraryDocument[];
  activeDocumentId: string | null;
  activeSource: DocumentSource | null;
  isBusy: boolean;
  busyMessage: string | null;
  onOpen: (document: LibraryDocument) => void;
  onOpenRecovery: (document: LibraryDocument) => void;
  onTogglePinned: (document: LibraryDocument) => void;
  onUpload: () => void;
  onClose: () => void;
}

export function DocumentLibraryModal({
  visible,
  documents,
  activeDocumentId,
  activeSource,
  isBusy,
  busyMessage,
  onOpen,
  onOpenRecovery,
  onTogglePinned,
  onUpload,
  onClose,
}: DocumentLibraryModalProps) {
  const { theme } = useTheme();
  return (
	<Modal visible={visible} animationType="slide" onRequestClose={onClose}>
	  <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
		<View style={[styles.header, { backgroundColor: theme.colors.surface, borderBottomColor: theme.colors.border }]}>
		  <Text style={[styles.title, { color: theme.colors.text }]}>📚 Documentos</Text>
		  <IconButton icon="✖" accessibilityLabel="Fechar documentos" disabled={isBusy} onPress={onClose} />
		</View>
		<View style={styles.uploadButton}>
		  <AppButton label="Enviar novo documento" icon="📤" disabled={isBusy} onPress={onUpload} />
		</View>
		<View style={styles.list}>
		  <DocumentList
			documents={documents}
			activeDocumentId={activeDocumentId}
			activeSource={activeSource}
			isBusy={isBusy}
			onOpen={onOpen}
			onOpenRecovery={onOpenRecovery}
			onTogglePinned={onTogglePinned}
		  />
		</View>
		<LoadingOverlay message={busyMessage} />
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
	justifyContent: 'space-between',
	padding: SPACING.md,
	borderBottomWidth: StyleSheet.hairlineWidth,
  },
  title: {
	fontSize: 20,
	fontWeight: '700',
  },
  uploadButton: {
	paddingHorizontal: SPACING.md,
	paddingTop: SPACING.md,
  },
  list: {
	flex: 1,
  },
});
