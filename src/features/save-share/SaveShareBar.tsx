import { Button, StyleSheet, Text, View } from 'react-native';

interface SaveShareBarProps {
  fileName: string;
  hasChanges: boolean;
  isBusy: boolean;
  onSaveAs: () => void;
  onShare: () => void;
  onClose: () => void;
}

export function SaveShareBar({ fileName, hasChanges, isBusy, onSaveAs, onShare, onClose }: SaveShareBarProps) {
  return (
	<View style={styles.bar}>
	  <Text style={styles.fileName} numberOfLines={1}>
		{hasChanges ? '● ' : ''}
		{fileName}
	  </Text>
	  <View style={styles.actions}>
		<Button title="Salvar como" color="#1e88e5" onPress={onSaveAs} disabled={isBusy} />
		<Button title="Compartilhar" color="#43a047" onPress={onShare} disabled={isBusy} />
		<Button title="Fechar" color="#90a4ae" onPress={onClose} disabled={isBusy} />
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
  fileName: {
	fontSize: 16,
	fontWeight: '600',
	color: '#1e3a5f',
  },
  actions: {
	flexDirection: 'row',
	justifyContent: 'space-between',
	gap: 8,
  },
});
