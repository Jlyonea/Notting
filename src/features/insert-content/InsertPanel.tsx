import { useEffect, useState } from 'react';
import { Alert, Button, Image, StyleSheet, Text, TextInput, View } from 'react-native';

import type { InsertContent, InsertPosition } from '../../shared/docx/insertContent';
import type { BlockSelection } from '../document-viewer/DocumentViewer';
import type { ImageSource, PickedImage } from './pickImage';
import { pickImage } from './pickImage';

interface InsertPanelProps {
  selection: BlockSelection | null;
  isBusy: boolean;
  onInsert: (content: InsertContent) => void;
  onCancel: () => void;
}

const ACTIVE_COLOR = '#1e88e5';
const INACTIVE_COLOR = '#90a4ae';

export function InsertPanel({ selection, isBusy, onInsert, onCancel }: InsertPanelProps) {
  const [position, setPosition] = useState<InsertPosition>('after');
  const [text, setText] = useState('');
  const [image, setImage] = useState<PickedImage | null>(null);

  useEffect(() => {
	if (!selection) {
	  setText('');
	  setImage(null);
	  setPosition('after');
	}
  }, [selection]);

  if (!selection) {
	return (
	  <View style={styles.panel}>
		<Text style={styles.hint}>Toque em um parágrafo do documento para escolher onde inserir.</Text>
	  </View>
	);
  }

  const handlePickImage = async (source: ImageSource) => {
	try {
	  const picked = await pickImage(source);
	  if (picked) {
		setImage(picked);
	  }
	} catch (error) {
	  Alert.alert('Não foi possível usar a imagem', error instanceof Error ? error.message : String(error));
	}
  };

  const canInsert = !isBusy && (text.trim().length > 0 || image !== null);

  return (
	<View style={styles.panel}>
	  <Text style={styles.selection} numberOfLines={2}>
		Selecionado: “{selection.previewText || '(parágrafo vazio)'}”
	  </Text>

	  <View style={styles.row}>
		<View style={styles.flexButton}>
		  <Button
			title="Inserir antes"
			color={position === 'before' ? ACTIVE_COLOR : INACTIVE_COLOR}
			onPress={() => setPosition('before')}
		  />
		</View>
		<View style={styles.flexButton}>
		  <Button
			title="Inserir depois"
			color={position === 'after' ? ACTIVE_COLOR : INACTIVE_COLOR}
			onPress={() => setPosition('after')}
		  />
		</View>
	  </View>

	  <TextInput
		style={styles.input}
		value={text}
		onChangeText={setText}
		placeholder="Anotação (opcional se houver imagem)"
		multiline
		editable={!isBusy}
	  />

	  <View style={styles.row}>
		<View style={styles.flexButton}>
		  <Button title="Galeria" onPress={() => handlePickImage('gallery')} disabled={isBusy} />
		</View>
		<View style={styles.flexButton}>
		  <Button title="Câmera" onPress={() => handlePickImage('camera')} disabled={isBusy} />
		</View>
	  </View>

	  {image && (
		<View style={styles.row}>
		  <Image source={{ uri: image.previewUri }} style={styles.thumbnail} />
		  <View style={styles.flexButton}>
			<Button title="Remover imagem" color="#e53935" onPress={() => setImage(null)} disabled={isBusy} />
		  </View>
		</View>
	  )}

	  <View style={styles.row}>
		<View style={styles.flexButton}>
		  <Button title="Cancelar" color={INACTIVE_COLOR} onPress={onCancel} disabled={isBusy} />
		</View>
		<View style={styles.flexButton}>
		  <Button
			title="Inserir"
			color={ACTIVE_COLOR}
			onPress={() => onInsert({ position, text, image })}
			disabled={!canInsert}
		  />
		</View>
	  </View>
	</View>
  );
}

const styles = StyleSheet.create({
  panel: {
	padding: 12,
	gap: 10,
	backgroundColor: '#ffffff',
	borderTopWidth: StyleSheet.hairlineWidth,
	borderTopColor: '#cfd8dc',
  },
  hint: {
	textAlign: 'center',
	color: '#4a5568',
  },
  selection: {
	fontStyle: 'italic',
	color: '#37474f',
  },
  row: {
	flexDirection: 'row',
	alignItems: 'center',
	gap: 8,
  },
  flexButton: {
	flex: 1,
  },
  input: {
	minHeight: 64,
	maxHeight: 140,
	borderWidth: 1,
	borderColor: '#cfd8dc',
	borderRadius: 6,
	padding: 8,
	textAlignVertical: 'top',
  },
  thumbnail: {
	width: 56,
	height: 56,
	borderRadius: 4,
  },
});
