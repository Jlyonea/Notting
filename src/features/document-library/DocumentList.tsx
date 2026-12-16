import { useState } from 'react';
import { FlatList, Image, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { AppButton } from '../../shared/ui/AppButton';
import { IconButton } from '../../shared/ui/IconButton';
import { RADIUS, SPACING } from '../../shared/ui/theme';
import { useTheme } from '../../shared/ui/themeContext';
import { formatFileSize, formatUpdatedAt } from './documentDetails';
import { getStoredFileUri } from './documentLibrary';
import type { DocumentSource } from './documentStatus';
import type { LibraryDocument } from './libraryIndex';
import { filterDocumentsByName } from './libraryIndex';

interface DocumentListProps {
  documents: LibraryDocument[];
  activeDocumentId?: string | null;
  activeSource?: DocumentSource | null;
  isBusy: boolean;
  onOpen: (document: LibraryDocument) => void;
  onOpenRecovery: (document: LibraryDocument) => void;
  onTogglePinned: (document: LibraryDocument) => void;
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
  onTogglePinned,
  onDiscardRecovery,
  onDelete,
}: DocumentListProps) {
  const { theme } = useTheme();
  const { colors, status } = theme;
  const [query, setQuery] = useState('');
  const visibleDocuments = filterDocumentsByName(documents, query);

  return (
	<View style={styles.container}>
	  {documents.length > 0 && (
		<View style={styles.searchRow}>
		  <TextInput
			value={query}
			onChangeText={setQuery}
			placeholder="🔍 Buscar pelo nome"
			placeholderTextColor={colors.placeholder}
			style={[
			  styles.searchInput,
			  { color: colors.text, backgroundColor: colors.inputBackground, borderColor: colors.border },
			]}
		  />
		  {query.length > 0 && <IconButton icon="✖" accessibilityLabel="Limpar busca" onPress={() => setQuery('')} />}
		</View>
	  )}
	  <FlatList
		data={visibleDocuments}
		keyExtractor={(item) => item.id}
		contentContainerStyle={styles.content}
		keyboardShouldPersistTaps="handled"
		ListEmptyComponent={
		  <Text style={[styles.empty, { color: colors.textMuted }]}>
			{documents.length === 0 ? '📭 Nenhum documento enviado ainda.' : `Nenhum documento com “${query}” no nome.`}
		  </Text>
		}
		renderItem={({ item }) => {
		  const isActive = item.id === activeDocumentId;
		  const isOriginalOpen = isActive && activeSource !== 'recovery';
		  const isRecoveryOpen = isActive && activeSource === 'recovery';
		  const recovery = item.recovery;
		  return (
			<View
			  style={[
				styles.card,
				{ backgroundColor: colors.surface, borderColor: colors.border },
				recovery && { borderColor: status.warning.border, borderWidth: 1 },
				isActive && { borderColor: colors.primary, borderWidth: 2 },
			  ]}
			>
			  <View style={styles.row}>
				<Pressable
				  style={({ pressed }) => [styles.row, styles.flex, pressed && styles.pressed]}
				  onPress={() => onOpen(item)}
				  disabled={isBusy}
				>
				  <View style={[styles.thumbnail, { backgroundColor: colors.surfaceAlt, borderColor: colors.border }]}>
					{item.thumbnail ? (
					  <Image source={{ uri: getStoredFileUri(item.thumbnail) }} style={styles.thumbnailImage} resizeMode="cover" />
					) : (
					  <Text style={styles.thumbnailIcon}>📄</Text>
					)}
				  </View>
				  <View style={styles.info}>
					<Text style={[styles.name, { color: colors.text }]} numberOfLines={2}>
					  {item.name}
					</Text>
					{isOriginalOpen && (
					  <Text style={[styles.openBadge, { color: colors.onSelection, backgroundColor: colors.selection }]}>
						👁 Aberto agora
					  </Text>
					)}
					{recovery ? (
					  <>
						<Text style={[styles.status, { color: status.info.text }]}>
						  🕘 Versão anterior · salva em {formatUpdatedAt(item.updatedAt)}
						</Text>
						{!isActive && (
						  <Text style={[styles.details, { color: colors.textMuted }]}>
							Toque para escolher: cópia não salva ou versão anterior.
						  </Text>
						)}
					  </>
					) : (
					  <Text style={[styles.status, { color: status.success.text }]}>✅ Salvo em {formatUpdatedAt(item.updatedAt)}</Text>
					)}
					<Text style={[styles.details, { color: colors.textMuted }]}>
					  {formatFileSize(item.size)}
					  {item.versions?.length ? ` · 🕘 ${item.versions.length} versão(ões)` : ''}
					</Text>
				  </View>
				</Pressable>
				<View style={styles.actions}>
				  <IconButton
					icon={item.pinned ? '⭐' : '☆'}
					accessibilityLabel={item.pinned ? 'Desafixar' : 'Fixar no topo'}
					active={item.pinned === true}
					disabled={isBusy}
					onPress={() => onTogglePinned(item)}
				  />
				  {onDelete && (
					<IconButton icon="🗑" accessibilityLabel="Excluir documento" disabled={isBusy} onPress={() => onDelete(item)} />
				  )}
				</View>
			  </View>
			  {recovery && (
				<View
				  style={[
					styles.recovery,
					{ borderLeftColor: status.warning.border, backgroundColor: status.warning.background },
					isRecoveryOpen && { borderWidth: 2, borderColor: colors.primary },
				  ]}
				>
				  <Pressable
					style={({ pressed }) => [styles.info, pressed && styles.pressed]}
					onPress={() => onOpenRecovery(item)}
					disabled={isBusy}
				  >
					<Text style={[styles.recoveryTitle, { color: status.warning.text }]}>
					  ⚠️ Cópia não salva{isRecoveryOpen ? ' · 👁 Aberta agora' : ''}
					</Text>
					<Text style={[styles.recoveryText, { color: status.warning.text }]}>
					  Criada ao fechar o app sem salvar em {formatUpdatedAt(recovery.createdAt)} ·{' '}
					  {formatFileSize(recovery.size)}
					</Text>
					<Text style={[styles.recoveryHint, { color: status.warning.text }]}>
					  Toque para revisar e salvar por cima da versão anterior.
					</Text>
				  </Pressable>
				  {onDiscardRecovery && (
					<AppButton
					  label="Descartar"
					  variant="danger"
					  compact
					  disabled={isBusy}
					  onPress={() => onDiscardRecovery(item)}
					/>
				  )}
				</View>
			  )}
			</View>
		  );
		}}
	  />
	</View>
  );
}

const styles = StyleSheet.create({
  container: {
	flex: 1,
  },
  searchRow: {
	flexDirection: 'row',
	alignItems: 'center',
	gap: SPACING.sm,
	paddingHorizontal: SPACING.md,
	paddingTop: SPACING.sm,
  },
  searchInput: {
	flex: 1,
	minHeight: 42,
	paddingHorizontal: SPACING.md,
	borderWidth: 1,
	borderRadius: RADIUS.md,
	fontSize: 15,
  },
  content: {
	padding: SPACING.md,
	gap: SPACING.sm,
  },
  empty: {
	textAlign: 'center',
	marginTop: SPACING.xl,
	fontSize: 15,
  },
  card: {
	padding: SPACING.md,
	gap: SPACING.sm,
	borderRadius: RADIUS.md,
	borderWidth: StyleSheet.hairlineWidth,
  },
  row: {
	flexDirection: 'row',
	alignItems: 'center',
	gap: SPACING.md,
  },
  flex: {
	flex: 1,
  },
  info: {
	flex: 1,
	gap: SPACING.xs,
  },
  pressed: {
	opacity: 0.6,
  },
  thumbnail: {
	width: 56,
	height: 72,
	borderRadius: RADIUS.sm,
	borderWidth: 1,
	alignItems: 'center',
	justifyContent: 'center',
	overflow: 'hidden',
  },
  thumbnailImage: {
	width: '100%',
	height: '100%',
  },
  thumbnailIcon: {
	fontSize: 26,
  },
  name: {
	fontSize: 16,
	fontWeight: '700',
  },
  openBadge: {
	alignSelf: 'flex-start',
	paddingHorizontal: SPACING.sm - 2,
	paddingVertical: 2,
	borderRadius: RADIUS.sm,
	fontSize: 12,
	fontWeight: '700',
	overflow: 'hidden',
  },
  status: {
	fontSize: 13,
	fontWeight: '600',
  },
  details: {
	fontSize: 12,
  },
  actions: {
	gap: SPACING.sm,
  },
  recovery: {
	flexDirection: 'row',
	alignItems: 'center',
	gap: SPACING.sm,
	marginLeft: SPACING.md,
	padding: SPACING.sm,
	borderRadius: RADIUS.sm,
	borderLeftWidth: 4,
  },
  recoveryTitle: {
	fontSize: 14,
	fontWeight: '700',
  },
  recoveryText: {
	fontSize: 12,
  },
  recoveryHint: {
	fontSize: 12,
	fontStyle: 'italic',
  },
});
