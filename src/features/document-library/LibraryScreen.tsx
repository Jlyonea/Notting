import { ActivityIndicator, Button, StyleSheet, Text, View } from 'react-native';

import { DocumentList } from './DocumentList';
import { STATUS_COLORS } from './documentStatus';
import type { LibraryDocument } from './libraryIndex';
import { countDocumentsWithRecovery } from './libraryIndex';

interface LibraryScreenProps {
  documents: LibraryDocument[];
  isBusy: boolean;
  onUpload: () => void;
  onOpen: (document: LibraryDocument) => void;
  onOpenRecovery: (document: LibraryDocument) => void;
  onDiscardRecovery: (document: LibraryDocument) => void;
  onDelete: (document: LibraryDocument) => void;
}

export function LibraryScreen({
  documents,
  isBusy,
  onUpload,
  onOpen,
  onOpenRecovery,
  onDiscardRecovery,
  onDelete,
}: LibraryScreenProps) {
  const recoveryCount = countDocumentsWithRecovery(documents);
  return (
	<View style={styles.container}>
	  <View style={styles.header}>
		<Text style={styles.title}>Notting</Text>
		<Text style={styles.subtitle}>
		  Envie um documento Word (.docx), toque no ponto desejado e insira anotações e imagens.
		</Text>
		<Button title="📤 Enviar documento Word" onPress={onUpload} color="#1e88e5" disabled={isBusy} />
	  </View>
	  {recoveryCount > 0 && (
		<View style={styles.recoveryNotice}>
		  <Text style={styles.recoveryNoticeText}>
			⚠️ O app foi fechado com alterações não salvas em{' '}
			{recoveryCount === 1 ? '1 documento' : `${recoveryCount} documentos`}. As cópias aparecem em amarelo
			abaixo da versão anterior: abra para revisar e salvar, ou descarte.
		  </Text>
		</View>
	  )}
	  <Text style={styles.sectionTitle}>Meus documentos</Text>
	  <View style={styles.list}>
		<DocumentList
		  documents={documents}
		  isBusy={isBusy}
		  onOpen={onOpen}
		  onOpenRecovery={onOpenRecovery}
		  onDiscardRecovery={onDiscardRecovery}
		  onDelete={onDelete}
		/>
	  </View>
	  {isBusy && (
		<View style={styles.loadingOverlay} pointerEvents="none">
		  <ActivityIndicator size="large" color="#1e88e5" />
		</View>
	  )}
	</View>
  );
}

const styles = StyleSheet.create({
  container: {
	flex: 1,
  },
  header: {
	alignItems: 'center',
	padding: 24,
	gap: 12,
  },
  title: {
	fontSize: 32,
	fontWeight: '700',
	color: '#1e3a5f',
  },
  subtitle: {
	fontSize: 16,
	textAlign: 'center',
	color: '#4a5568',
  },
  recoveryNotice: {
	marginHorizontal: 12,
	marginBottom: 12,
	padding: 10,
	borderRadius: 8,
	borderLeftWidth: 4,
	borderLeftColor: STATUS_COLORS.warning.border,
	backgroundColor: STATUS_COLORS.warning.background,
  },
  recoveryNoticeText: {
	fontSize: 13,
	fontWeight: '500',
	color: STATUS_COLORS.warning.text,
  },
  sectionTitle: {
	paddingHorizontal: 12,
	fontSize: 14,
	fontWeight: '700',
	color: '#37474f',
	textTransform: 'uppercase',
  },
  list: {
	flex: 1,
  },
  loadingOverlay: {
	...StyleSheet.absoluteFillObject,
	alignItems: 'center',
	justifyContent: 'center',
  },
});
