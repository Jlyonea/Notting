import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef, useState } from 'react';
import {
  Alert,
  AppState,
  BackHandler,
  KeyboardAvoidingView,
  StatusBar as NativeStatusBar,
  StyleSheet,
  View,
} from 'react-native';
import type { AppStateStatus } from 'react-native';

import {
  addLibraryDocument,
  deleteLibraryDocument,
  discardRecoveryCopy,
  listLibraryDocuments,
  readLibraryDocument,
  readRecoveryCopy,
  saveLibraryDocument,
  saveRecoveryCopy,
} from './src/features/document-library/documentLibrary';
import { DocumentLibraryModal } from './src/features/document-library/DocumentLibraryModal';
import type { DocumentSource } from './src/features/document-library/documentStatus';
import { getEditorStatusMessages } from './src/features/document-library/documentStatus';
import { DocumentStatusBanner } from './src/features/document-library/DocumentStatusBanner';
import type { LibraryDocument } from './src/features/document-library/libraryIndex';
import { findDocumentByName } from './src/features/document-library/libraryIndex';
import { LibraryScreen } from './src/features/document-library/LibraryScreen';
import {
  askDuplicateDocument,
  askUnsavedChanges,
  confirmDeleteDocument,
  confirmDiscardRecovery,
  confirmReplaceWithRecovery,
} from './src/features/document-library/prompts';
import type { BlockSelection } from './src/features/document-viewer/DocumentViewer';
import { DocumentViewer } from './src/features/document-viewer/DocumentViewer';
import { pickDocument } from './src/features/document-viewer/pickDocument';
import { InsertPanel } from './src/features/insert-content/InsertPanel';
import type { UndoEntry } from './src/features/insert-content/undoHistory';
import { popUndoEntry, pushUndoEntry } from './src/features/insert-content/undoHistory';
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

interface ActiveDocument {
  entry: LibraryDocument;
  source: DocumentSource;
  data: Uint8Array;
  savedData: Uint8Array;
  openedRecoveryCreatedAt?: number;
}

export default function App() {
  const [documents, setDocuments] = useState<LibraryDocument[]>([]);
  const [activeDocument, setActiveDocument] = useState<ActiveDocument | null>(null);
  const [undoStack, setUndoStack] = useState<UndoEntry[]>([]);
  const [previewBase64, setPreviewBase64] = useState<string | null>(null);
  const [focusBlockIndex, setFocusBlockIndex] = useState<number | null>(null);
  const [selection, setSelection] = useState<BlockSelection | null>(null);
  const [isLibraryVisible, setIsLibraryVisible] = useState(false);
  const [isBusy, setIsBusy] = useState(false);
  const [hasSessionRecovery, setHasSessionRecovery] = useState(false);
  // Id of the document whose recovery copy was written in this session (the app went to the background).
  const sessionRecoveryRef = useRef<string | null>(null);
  // Changes the user chose to discard; they stay in state until the next document opens and must not be recovered.
  const discardedDataRef = useRef<Uint8Array | null>(null);

  // Undo restores older data, so comparing references tells whether the current state is the saved one.
  const hasChanges = activeDocument !== null && activeDocument.data !== activeDocument.savedData;
  const canSave = hasChanges || activeDocument?.source === 'recovery';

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

  const refreshDocuments = async () => {
	setDocuments(await listLibraryDocuments());
  };

  useEffect(() => {
	runTask('Não foi possível carregar os documentos', refreshDocuments);
  }, []);

  const showDocument = (
	entry: LibraryDocument,
	data: Uint8Array,
	preview: string,
	source: DocumentSource = 'original',
  ) => {
	clearSessionRecovery();
	discardedDataRef.current = null;
	setActiveDocument({
	  entry,
	  source,
	  data,
	  savedData: data,
	  openedRecoveryCreatedAt: source === 'recovery' ? entry.recovery?.createdAt : undefined,
	});
	setPreviewBase64(preview);
	setFocusBlockIndex(null);
	setSelection(null);
	setUndoStack([]);
	setIsLibraryVisible(false);
  };

  const closeDocument = () => {
	clearSessionRecovery();
	discardedDataRef.current = null;
	setActiveDocument(null);
	setPreviewBase64(null);
	setFocusBlockIndex(null);
	setSelection(null);
	setUndoStack([]);
	setIsLibraryVisible(false);
  };

  const clearSessionRecovery = () => {
	sessionRecoveryRef.current = null;
	setHasSessionRecovery(false);
  };

  /**
   * Undoes the recovery copy written in this session when the user ends it on purpose (saved, discarded or no
   * changes left). A reopened recovery copy goes back to the content it had when it was opened.
   */
  const cleanUpSessionRecovery = async (current: ActiveDocument) => {
	if (sessionRecoveryRef.current !== current.entry.id) {
	  return;
	}
	clearSessionRecovery();
	if (current.source === 'recovery' && current.openedRecoveryCreatedAt !== undefined) {
	  await saveRecoveryCopy(current.entry, current.savedData, current.openedRecoveryCreatedAt);
	} else {
	  await discardRecoveryCopy(current.entry);
	}
  };

  /**
   * Saves the open version over the stored document. Saving a recovery copy replaces the previous version, so it
   * asks first. Returns false when the user gives up.
   */
  const saveActiveDocument = async (): Promise<boolean> => {
	if (!activeDocument) {
	  return false;
	}
	const { entry, data, source } = activeDocument;
	if (source === 'recovery' && !(await confirmReplaceWithRecovery(entry.name, entry.updatedAt))) {
	  return false;
	}
	let saved = await saveLibraryDocument(entry, data);
	if (source === 'recovery' || sessionRecoveryRef.current === entry.id) {
	  saved = (await discardRecoveryCopy(saved)) ?? saved;
	}
	clearSessionRecovery();
	setActiveDocument({ entry: saved, source: 'original', data, savedData: data });
	await refreshDocuments();
	return true;
  };

  /**
   * Asks what to do with unsaved changes. Returns false when the user wants to keep editing.
   */
  const resolveUnsavedChanges = async (): Promise<boolean> => {
	if (!activeDocument) {
	  return true;
	}
	if (hasChanges) {
	  const choice = await askUnsavedChanges(activeDocument.entry.name);
	  if (choice === 'cancel') {
		return false;
	  }
	  if (choice === 'save') {
		return saveActiveDocument();
	  }
	  discardedDataRef.current = activeDocument.data;
	}
	await cleanUpSessionRecovery(activeDocument);
	return true;
  };

  const handleUpload = () =>
	runTask('Não foi possível enviar o documento', async () => {
	  if (!(await resolveUnsavedChanges())) {
		return;
	  }
	  const picked = await pickDocument();
	  if (!picked) {
		return;
	  }
	  const preview = await createPreviewBase64(picked.data);

	  const existing = findDocumentByName(await listLibraryDocuments(), picked.name);
	  let entry: LibraryDocument;
	  if (existing) {
		const choice = await askDuplicateDocument(existing.name);
		if (choice === 'cancel') {
		  return;
		}
		entry =
		  choice === 'replace'
			? await saveLibraryDocument(existing, picked.data)
			: await addLibraryDocument(picked.name, picked.data);
	  } else {
		entry = await addLibraryDocument(picked.name, picked.data);
	  }

	  await refreshDocuments();
	  showDocument(entry, picked.data, preview);
	});

  const openVersion = (entry: LibraryDocument, source: DocumentSource) =>
	runTask('Não foi possível abrir o documento', async () => {
	  if (activeDocument?.entry.id === entry.id && activeDocument.source === source) {
		setIsLibraryVisible(false);
		return;
	  }
	  if (!(await resolveUnsavedChanges())) {
		return;
	  }
	  const current = (await listLibraryDocuments()).find((document) => document.id === entry.id);
	  if (!current) {
		throw new Error(`"${entry.name}" is no longer in the document library.`);
	  }
	  const data = source === 'recovery' ? await readRecoveryCopy(current) : await readLibraryDocument(current);
	  showDocument(current, data, await createPreviewBase64(data), source);
	  await refreshDocuments();
	});

  const handleOpenDocument = (entry: LibraryDocument) => openVersion(entry, 'original');

  const handleOpenRecovery = (entry: LibraryDocument) => openVersion(entry, 'recovery');

  const handleDiscardRecovery = (entry: LibraryDocument) =>
	runTask('Não foi possível descartar a cópia', async () => {
	  if (!entry.recovery || !(await confirmDiscardRecovery(entry.name, entry.recovery.createdAt))) {
		return;
	  }
	  await discardRecoveryCopy(entry);
	  await refreshDocuments();
	});

  const handleDeleteDocument = (entry: LibraryDocument) =>
	runTask('Não foi possível excluir o documento', async () => {
	  if (!(await confirmDeleteDocument(entry.name, entry.recovery !== undefined))) {
		return;
	  }
	  await deleteLibraryDocument(entry);
	  await refreshDocuments();
	});

  const handleInsert = (content: InsertContent) => {
	if (!activeDocument || !selection) {
	  return;
	}
	runTask('Não foi possível inserir o conteúdo', async () => {
	  const result = await insertContent(activeDocument.data, { ...content, blockIndex: selection.blockIndex });
	  const preview = await createPreviewBase64(result.data);
	  setUndoStack((stack) =>
		pushUndoEntry(stack, { data: activeDocument.data, focusBlockIndex: selection.blockIndex }),
	  );
	  setActiveDocument({ ...activeDocument, data: result.data });
	  setPreviewBase64(preview);
	  setFocusBlockIndex(result.firstInsertedIndex);
	  setSelection(null);
	});
  };

  const handleUndo = () => {
	if (!activeDocument || undoStack.length === 0) {
	  return;
	}
	runTask('Não foi possível desfazer', async () => {
	  const { stack, entry } = popUndoEntry(undoStack);
	  if (!entry) {
		return;
	  }
	  const preview = await createPreviewBase64(entry.data);
	  setUndoStack(stack);
	  setActiveDocument({ ...activeDocument, data: entry.data });
	  setPreviewBase64(preview);
	  setFocusBlockIndex(entry.focusBlockIndex);
	  setSelection(null);
	});
  };

  const handleSave = () =>
	runTask('Não foi possível salvar o documento', async () => {
	  await saveActiveDocument();
	});

  const handleSaveAs = () => {
	if (!activeDocument) {
	  return;
	}
	runTask('Não foi possível salvar o documento', async () => {
	  const fileName = buildEditedFileName(activeDocument.entry.name);
	  const savedUri = await saveDocumentAs(fileName, activeDocument.data);
	  if (savedUri) {
		const isSavedInApp = await saveActiveDocument();
		Alert.alert(
		  '✅ Documento salvo',
		  isSavedInApp
			? `Arquivo "${fileName}" salvo na pasta escolhida e no Notting.`
			: `Arquivo "${fileName}" salvo na pasta escolhida. A versão anterior no Notting não foi alterada.`,
		);
	  }
	});
  };

  const handleShare = () => {
	if (!activeDocument) {
	  return;
	}
	runTask('Não foi possível compartilhar o documento', () =>
	  shareDocument(buildEditedFileName(activeDocument.entry.name), activeDocument.data),
	);
  };

  const handleClose = () =>
	runTask('Não foi possível fechar o documento', async () => {
	  if (!(await resolveUnsavedChanges())) {
		return;
	  }
	  closeDocument();
	  await refreshDocuments();
	});

  const handleBackPressRef = useRef<() => boolean>(() => false);
  handleBackPressRef.current = () => {
	if (!activeDocument) {
	  return false;
	}
	if (isBusy) {
	  return true;
	}
	if (isLibraryVisible) {
	  setIsLibraryVisible(false);
	} else if (selection) {
	  setSelection(null);
	} else {
	  handleClose();
	}
	return true;
  };

  useEffect(() => {
	const subscription = BackHandler.addEventListener('hardwareBackPress', () => handleBackPressRef.current());
	return () => subscription.remove();
  }, []);

  // Android may kill the app at any time while it is in the background, so unsaved changes go to a recovery copy
  // as soon as the app leaves the screen (home, app switch, screen lock, pickers, camera, share sheet).
  const handleAppStateRef = useRef<(state: AppStateStatus) => void>(() => undefined);
  handleAppStateRef.current = (state) => {
	if (state !== 'background' || !activeDocument) {
	  return;
	}
	const current = activeDocument;
	const hasUnsavedChanges = current.data !== current.savedData && current.data !== discardedDataRef.current;
	let task: Promise<unknown>;
	if (hasUnsavedChanges) {
	  sessionRecoveryRef.current = current.entry.id;
	  setHasSessionRecovery(true);
	  task = saveRecoveryCopy(current.entry, current.data);
	} else {
	  task = cleanUpSessionRecovery(current);
	}
	task.catch((error: unknown) => console.warn('Could not update the recovery copy.', error));
  };

  useEffect(() => {
	const subscription = AppState.addEventListener('change', (state) => handleAppStateRef.current(state));
	return () => subscription.remove();
  }, []);

  const statusMessages = activeDocument
	? getEditorStatusMessages({
		source: activeDocument.source,
		hasChanges,
		savedAt: activeDocument.entry.updatedAt,
		openedRecoveryCreatedAt: activeDocument.openedRecoveryCreatedAt,
		pendingRecoveryCreatedAt:
		  activeDocument.source === 'original' && !hasSessionRecovery
			? activeDocument.entry.recovery?.createdAt
			: undefined,
	  })
	: [];

  return (
	<View style={styles.root}>
	  <StatusBar style="dark" />
	  {activeDocument && previewBase64 ? (
		<KeyboardAvoidingView style={styles.editor} behavior="padding">
		  <SaveShareBar
			fileName={activeDocument.entry.name}
			hasChanges={hasChanges}
			canSave={canSave}
			canUndo={undoStack.length > 0}
			isBusy={isBusy}
			onUndo={handleUndo}
			onOpenLibrary={() => setIsLibraryVisible(true)}
			onSave={handleSave}
			onSaveAs={handleSaveAs}
			onShare={handleShare}
			onClose={handleClose}
		  />
		  <DocumentStatusBanner messages={statusMessages} />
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
		  <DocumentLibraryModal
			visible={isLibraryVisible}
			documents={documents}
			activeDocumentId={activeDocument.entry.id}
			activeSource={activeDocument.source}
			isBusy={isBusy}
			onOpen={handleOpenDocument}
			onOpenRecovery={handleOpenRecovery}
			onUpload={handleUpload}
			onClose={() => setIsLibraryVisible(false)}
		  />
		</KeyboardAvoidingView>
	  ) : (
		<LibraryScreen
		  documents={documents}
		  isBusy={isBusy}
		  onUpload={handleUpload}
		  onOpen={handleOpenDocument}
		  onOpenRecovery={handleOpenRecovery}
		  onDiscardRecovery={handleDiscardRecovery}
		  onDelete={handleDeleteDocument}
		/>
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
