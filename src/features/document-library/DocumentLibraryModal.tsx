import { Button, Modal, StyleSheet, Text, View } from 'react-native';

import { DocumentList } from './DocumentList';
import type { DocumentSource } from './documentStatus';
import type { LibraryDocument } from './libraryIndex';

interface DocumentLibraryModalProps {
  visible: boolean;
  documents: LibraryDocument[];
  activeDocumentId: string | null;
  activeSource: DocumentSource | null;
  isBusy: boolean;
  onOpen: (document: LibraryDocument) => void;
  onOpenRecovery: (document: LibraryDocument) => void;
  onUpload: () => void;
  onClose: () => void;
}

export function DocumentLibraryModal({
  visible,
  documents,
  activeDocumentId,
  activeSource,
  isBusy,
  onOpen,
  onOpenRecovery,
  onUpload,
  onClose,
}: DocumentLibraryModalProps) {
  return (
	<Modal visible={visible} animationType="slide" onRequestClose={onClose}>
	  <View style={styles.container}>
		<View style={styles.header}>
		  <Text style={styles.title}>📚 Documentos</Text>
		  <Button title="✖ Fechar" color="#90a4ae" onPress={onClose} disabled={isBusy} />
		</View>
		<View style={styles.uploadButton}>
		  <Button title="📤 Enviar novo documento" color="#1e88e5" onPress={onUpload} disabled={isBusy} />
		</View>
		<View style={styles.list}>
		  <DocumentList
			documents={documents}
			activeDocumentId={activeDocumentId}
			activeSource={activeSource}
			isBusy={isBusy}
			onOpen={onOpen}
			onOpenRecovery={onOpenRecovery}
		  />
		</View>
	  </View>
	</Modal>
  );
}

const styles = StyleSheet.create({
  container: {
	flex: 1,
	backgroundColor: '#f5f7fa',
  },
  header: {
	flexDirection: 'row',
	alignItems: 'center',
	justifyContent: 'space-between',
	padding: 12,
	backgroundColor: '#ffffff',
	borderBottomWidth: StyleSheet.hairlineWidth,
	borderBottomColor: '#cfd8dc',
  },
  title: {
	fontSize: 20,
	fontWeight: '700',
	color: '#1e3a5f',
  },
  uploadButton: {
	paddingHorizontal: 12,
	paddingTop: 12,
  },
  list: {
	flex: 1,
  },
});
