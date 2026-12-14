import { Button, StyleSheet, Text, View } from 'react-native';

import { STATUS_COLORS } from '../document-library/documentStatus';

interface SaveShareBarProps {
  fileName: string;
  hasChanges: boolean;
  canSave: boolean;
  canUndo: boolean;
  isBusy: boolean;
  onUndo: () => void;
  onOpenLibrary: () => void;
  onSave: () => void;
  onSaveAs: () => void;
  onShare: () => void;
  onClose: () => void;
}

export function SaveShareBar({
  fileName,
  hasChanges,
  canSave,
  canUndo,
  isBusy,
  onUndo,
  onOpenLibrary,
  onSave,
  onSaveAs,
  onShare,
  onClose,
}: SaveShareBarProps) {
  return (
	<View style={styles.bar}>
	  <View style={styles.titleRow}>
		<Text style={styles.fileName} numberOfLines={1}>
		  {hasChanges && <Text style={styles.unsavedDot}>● </Text>}
		  {fileName}
		</Text>
		<Button title="↶ Desfazer" color="#546e7a" onPress={onUndo} disabled={isBusy || !canUndo} />
		<Button title="📚 Documentos" color="#3949ab" onPress={onOpenLibrary} disabled={isBusy} />
	  </View>
	  <View style={styles.actions}>
		<Button title="💾 Salvar" color="#43a047" onPress={onSave} disabled={isBusy || !canSave} />
		<Button title="📁 Salvar como" color="#1e88e5" onPress={onSaveAs} disabled={isBusy} />
		<Button title="📤 Compartilhar" color="#1e88e5" onPress={onShare} disabled={isBusy} />
		<Button title="✖ Fechar" color="#90a4ae" onPress={onClose} disabled={isBusy} />
	  </View>
	</View>
  );
}

const styles = StyleSheet.create({
  bar: {
	paddingHorizontal: 12,
	paddingVertical: 8,
	gap: 8,
	backgroundColor: '#ffffff',
	borderBottomWidth: StyleSheet.hairlineWidth,
	borderBottomColor: '#cfd8dc',
  },
  titleRow: {
	flexDirection: 'row',
	alignItems: 'center',
	gap: 8,
  },
  fileName: {
	flex: 1,
	fontSize: 16,
	fontWeight: '600',
	color: '#1e3a5f',
  },
  unsavedDot: {
	color: STATUS_COLORS.warning.border,
  },
  actions: {
	flexDirection: 'row',
	flexWrap: 'wrap',
	justifyContent: 'space-between',
	gap: 8,
  },
});
