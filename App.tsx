import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  BackHandler,
  KeyboardAvoidingView,
  StatusBar as NativeStatusBar,
  StyleSheet,
  View,
} from 'react-native';

import type { BlockSelection } from './src/features/document-viewer/DocumentViewer';
import { DocumentViewer } from './src/features/document-viewer/DocumentViewer';
import { OpenDocumentScreen } from './src/features/document-viewer/OpenDocumentScreen';
import type { OpenedDocument } from './src/features/document-viewer/pickDocument';
import { pickDocument } from './src/features/document-viewer/pickDocument';
import { InsertPanel } from './src/features/insert-content/InsertPanel';
import { buildEditedFileName } from './src/features/save-share/fileName';
import { SaveShareBar } from './src/features/save-share/SaveShareBar';
import { saveDocumentAs, shareDocument } from './src/features/save-share/saveDocument';
import type { InsertContent } from './src/shared/docx/insertContent';
import { insertContent } from './src/shared/docx/insertContent';
import { createPreviewBase64 } from './src/shared/docx/previewMarkers';

const BOTTOM_SAFE_PADDING = 24;

function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

export default function App() {
  const [openedDocument, setOpenedDocument] = useState<OpenedDocument | null>(null);
  const [previewBase64, setPreviewBase64] = useState<string | null>(null);
  const [focusBlockIndex, setFocusBlockIndex] = useState<number | null>(null);
  const [selection, setSelection] = useState<BlockSelection | null>(null);
  const [hasChanges, setHasChanges] = useState(false);
  const [isBusy, setIsBusy] = useState(false);

  const runTask = async (errorTitle: string, task: () => Promise<void>) => {
	setIsBusy(true);
	try {
	  await task();
	} catch (error) {
	  Alert.alert(errorTitle, getErrorMessage(error));
	} finally {
	  setIsBusy(false);
	}
  };

  const resetDocument = useCallback(() => {
	setOpenedDocument(null);
	setPreviewBase64(null);
	setFocusBlockIndex(null);
	setSelection(null);
	setHasChanges(false);
  }, []);

  const handleOpen = () =>
	runTask('Não foi possível abrir o documento', async () => {
	  const picked = await pickDocument();
	  if (!picked) {
		return;
	  }
	  const preview = await createPreviewBase64(picked.data);
	  setOpenedDocument(picked);
	  setPreviewBase64(preview);
	  setFocusBlockIndex(null);
	  setSelection(null);
	  setHasChanges(false);
	});

  const handleInsert = (content: InsertContent) => {
	if (!openedDocument || !selection) {
	  return;
	}
	runTask('Não foi possível inserir o conteúdo', async () => {
	  const result = await insertContent(openedDocument.data, { ...content, blockIndex: selection.blockIndex });
	  const preview = await createPreviewBase64(result.data);
	  setOpenedDocument({ ...openedDocument, data: result.data });
	  setPreviewBase64(preview);
	  setFocusBlockIndex(result.firstInsertedIndex);
	  setSelection(null);
	  setHasChanges(true);
	});
  };

  const handleSaveAs = () => {
	if (!openedDocument) {
	  return;
	}
	runTask('Não foi possível salvar o documento', async () => {
	  const fileName = buildEditedFileName(openedDocument.name);
	  const savedUri = await saveDocumentAs(fileName, openedDocument.data);
	  if (savedUri) {
		setHasChanges(false);
		Alert.alert('Documento salvo', `Arquivo "${fileName}" salvo na pasta escolhida.`);
	  }
	});
  };

  const handleShare = () => {
	if (!openedDocument) {
	  return;
	}
	runTask('Não foi possível compartilhar o documento', () =>
	  shareDocument(buildEditedFileName(openedDocument.name), openedDocument.data),
	);
  };

  const handleClose = useCallback(() => {
	if (!hasChanges) {
	  resetDocument();
	  return;
	}
	Alert.alert('Descartar alterações?', 'O documento tem alterações que não foram salvas.', [
	  { text: 'Continuar editando', style: 'cancel' },
	  { text: 'Descartar', style: 'destructive', onPress: resetDocument },
	]);
  }, [hasChanges, resetDocument]);

  useEffect(() => {
	const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
	  if (!openedDocument) {
		return false;
	  }
	  if (selection) {
		setSelection(null);
	  } else {
		handleClose();
	  }
	  return true;
	});
	return () => subscription.remove();
  }, [openedDocument, selection, handleClose]);

  return (
	<View style={styles.root}>
	  <StatusBar style="dark" />
	  {openedDocument && previewBase64 ? (
		<KeyboardAvoidingView style={styles.editor} behavior="padding">
		  <SaveShareBar
			fileName={openedDocument.name}
			hasChanges={hasChanges}
			isBusy={isBusy}
			onSaveAs={handleSaveAs}
			onShare={handleShare}
			onClose={handleClose}
		  />
		  <DocumentViewer
			previewBase64={previewBase64}
			focusBlockIndex={focusBlockIndex}
			hasSelection={selection !== null}
			onBlockSelected={setSelection}
			onError={(message) => Alert.alert('Não foi possível exibir o documento', message)}
		  />
		  <InsertPanel
			selection={selection}
			isBusy={isBusy}
			onInsert={handleInsert}
			onCancel={() => setSelection(null)}
		  />
		</KeyboardAvoidingView>
	  ) : (
		<OpenDocumentScreen isBusy={isBusy} onOpen={handleOpen} />
	  )}
	</View>
  );
}

const styles = StyleSheet.create({
  root: {
	flex: 1,
	backgroundColor: '#f5f7fa',
	paddingTop: NativeStatusBar.currentHeight ?? 0,
	paddingBottom: BOTTOM_SAFE_PADDING,
  },
  editor: {
	flex: 1,
  },
});
