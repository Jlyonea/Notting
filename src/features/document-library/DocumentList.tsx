import { Button, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';

import { formatFileSize, formatUpdatedAt } from './documentDetails';
import type { DocumentSource } from './documentStatus';
import { STATUS_COLORS } from './documentStatus';
import type { LibraryDocument } from './libraryIndex';

interface DocumentListProps {
  documents: LibraryDocument[];
  activeDocumentId?: string | null;
  activeSource?: DocumentSource | null;
  isBusy: boolean;
  onOpen: (document: LibraryDocument) => void;
  onOpenRecovery: (document: LibraryDocument) => void;
  onDiscardRecovery?: (document: LibraryDocument) => void;
  onDelete?: (document: LibraryDocument) => void;
}

export function DocumentList({
  documents,
  activeDocumentId,
  activeSource,
  isBusy,
  onOpen,
  onOpenRecovery,
  onDiscardRecovery,
  onDelete,
}: DocumentListProps) {
  return (
	<FlatList
	  data={documents}
	  keyExtractor={(item) => item.id}
	  contentContainerStyle={styles.content}
	  ListEmptyComponent={<Text style={styles.empty}>Nenhum documento enviado ainda.</Text>}
	  renderItem={({ item }) => {
		const isActive = item.id === activeDocumentId;
		const isOriginalOpen = isActive && activeSource !== 'recovery';
		const isRecoveryOpen = isActive && activeSource === 'recovery';
		const recovery = item.recovery;
		return (
		  <View style={[styles.card, recovery && styles.cardWithRecovery, isActive && styles.activeCard]}>
			<View style={styles.row}>
			  <Pressable
				style={({ pressed }) => [styles.info, pressed && styles.pressed]}
				onPress={() => onOpen(item)}
				disabled={isBusy}
			  >
				<Text style={styles.name} numberOfLines={2}>
				  📄 {item.name}
				</Text>
				{isOriginalOpen && <Text style={styles.openBadge}>👁 Aberto agora</Text>}
				{recovery ? (
				  <Text style={styles.previousVersion}>🕘 Versão anterior · salva em {formatUpdatedAt(item.updatedAt)}</Text>
				) : (
				  <Text style={styles.saved}>✅ Salvo em {formatUpdatedAt(item.updatedAt)}</Text>
				)}
				<Text style={styles.details}>{formatFileSize(item.size)}</Text>
			  </Pressable>
			  {onDelete && (
				<Button title="🗑 Excluir" color={STATUS_COLORS.danger.border} onPress={() => onDelete(item)} disabled={isBusy} />
			  )}
			</View>
			{recovery && (
			  <View style={[styles.recovery, isRecoveryOpen && styles.activeRecovery]}>
				<Pressable
				  style={({ pressed }) => [styles.info, pressed && styles.pressed]}
				  onPress={() => onOpenRecovery(item)}
				  disabled={isBusy}
				>
				  <Text style={styles.recoveryTitle}>⚠️ Cópia não salva{isRecoveryOpen ? ' · 👁 Aberta agora' : ''}</Text>
				  <Text style={styles.recoveryText}>
					Criada ao fechar o app sem salvar em {formatUpdatedAt(recovery.createdAt)} ·{' '}
					{formatFileSize(recovery.size)}
				  </Text>
				  <Text style={styles.recoveryHint}>Toque para revisar e salvar por cima da versão anterior.</Text>
				</Pressable>
				{onDiscardRecovery && (
				  <Button
					title="Descartar"
					color={STATUS_COLORS.danger.border}
					onPress={() => onDiscardRecovery(item)}
					disabled={isBusy}
				  />
				)}
			  </View>
			)}
		  </View>
		);
	  }}
	/>
  );
}

const styles = StyleSheet.create({
  content: {
	padding: 12,
	gap: 8,
  },
  empty: {
	textAlign: 'center',
	color: '#78909c',
	marginTop: 24,
  },
  card: {
	padding: 12,
	gap: 8,
	borderRadius: 8,
	backgroundColor: '#ffffff',
	borderWidth: StyleSheet.hairlineWidth,
	borderColor: '#cfd8dc',
  },
  cardWithRecovery: {
	borderColor: STATUS_COLORS.warning.border,
	borderWidth: 1,
  },
  activeCard: {
	borderColor: '#1e88e5',
	borderWidth: 2,
  },
  row: {
	flexDirection: 'row',
	alignItems: 'center',
	gap: 8,
  },
  info: {
	flex: 1,
	gap: 4,
  },
  pressed: {
	opacity: 0.6,
  },
  name: {
	fontSize: 16,
	fontWeight: '600',
	color: '#1e3a5f',
  },
  openBadge: {
	alignSelf: 'flex-start',
	paddingHorizontal: 6,
	paddingVertical: 2,
	borderRadius: 4,
	fontSize: 12,
	fontWeight: '600',
	color: '#0d47a1',
	backgroundColor: '#e3f2fd',
  },
  saved: {
	fontSize: 13,
	fontWeight: '500',
	color: STATUS_COLORS.success.text,
  },
  previousVersion: {
	fontSize: 13,
	fontWeight: '500',
	color: STATUS_COLORS.info.text,
  },
  details: {
	fontSize: 12,
	color: '#607d8b',
  },
  recovery: {
	flexDirection: 'row',
	alignItems: 'center',
	gap: 8,
	marginLeft: 12,
	padding: 8,
	borderRadius: 6,
	borderLeftWidth: 4,
	borderLeftColor: STATUS_COLORS.warning.border,
	backgroundColor: STATUS_COLORS.warning.background,
  },
  activeRecovery: {
	borderWidth: 2,
	borderColor: '#1e88e5',
  },
  recoveryTitle: {
	fontSize: 14,
	fontWeight: '700',
	color: STATUS_COLORS.warning.text,
  },
  recoveryText: {
	fontSize: 12,
	color: STATUS_COLORS.warning.text,
  },
  recoveryHint: {
	fontSize: 12,
	fontStyle: 'italic',
	color: STATUS_COLORS.warning.text,
  },
});
