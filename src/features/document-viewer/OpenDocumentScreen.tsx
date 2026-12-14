import { ActivityIndicator, Button, StyleSheet, Text, View } from 'react-native';

interface OpenDocumentScreenProps {
  isBusy: boolean;
  onOpen: () => void;
}

export function OpenDocumentScreen({ isBusy, onOpen }: OpenDocumentScreenProps) {
  return (
	<View style={styles.container}>
	  <Text style={styles.title}>Notting</Text>
	  <Text style={styles.subtitle}>
		Abra um documento Word (.docx), toque no ponto desejado e insira anotações e imagens.
	  </Text>
	  {isBusy ? (
		<ActivityIndicator size="large" color="#1e88e5" />
	  ) : (
		<Button title="Abrir documento Word" onPress={onOpen} color="#1e88e5" />
	  )}
	</View>
  );
}

const styles = StyleSheet.create({
  container: {
	flex: 1,
	alignItems: 'center',
	justifyContent: 'center',
	padding: 24,
	gap: 16,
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
});
