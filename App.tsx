import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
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
  readDocumentVersion,
  readLibraryDocument,
  readRecoveryCopy,
  saveDocumentThumbnail,
  saveLibraryDocument,
  saveRecoveryCopy,
  setDocumentPinned,
} from './src/features/document-library/documentLibrary';
import { DocumentLibraryModal } from './src/features/document-library/DocumentLibraryModal';
import type { DocumentSource } from './src/features/document-library/documentStatus';
import { getEditorStatusMessages } from './src/features/document-library/documentStatus';
import { DocumentStatusBanner } from './src/features/document-library/DocumentStatusBanner';
import type { DocumentVersion, LibraryDocument } from './src/features/document-library/libraryIndex';
import { findDocumentByName } from './src/features/document-library/libraryIndex';
import { LibraryScreen } from './src/features/document-library/LibraryScreen';
import {
  askDuplicateDocument,
  askPendingRecoveryOnSave,
  askUnsavedChanges,
  askWhichVersion,
  confirmDeleteDocument,
  confirmDiscardRecovery,
  confirmReplaceWithRecovery,
  confirmRestoreVersion,
} from './src/features/document-library/prompts';
import type {
  BlockSelection,
  DocumentViewerHandle,
  SearchResult,
  ViewerDraft,
} from './src/features/document-viewer/DocumentViewer';
import { DocumentViewer } from './src/features/document-viewer/DocumentViewer';
import { pickDocument } from './src/features/document-viewer/pickDocument';
import { createPdf } from './src/features/export-pdf/createPdf';
import { askPdfDestination } from './src/features/export-pdf/pdfPrompts';
import { toPdfFileName } from './src/features/export-pdf/printHtml';
import { BlockActionPanel } from './src/features/insert-content/BlockActionPanel';
import type { UndoEntry } from './src/features/insert-content/undoHistory';
import { popUndoEntry, pushUndoEntry } from './src/features/insert-content/undoHistory';
import { PermissionsScreen } from './src/features/permissions/PermissionsScreen';
import { EditorToolbar } from './src/features/save-share/EditorToolbar';
import { buildEditedFileName } from './src/features/save-share/fileName';
import { PDF_FORMAT, saveDocumentAs, shareDocument } from './src/features/save-share/saveDocument';
import { SearchBar } from './src/features/search/SearchBar';
import { readSettings, updateSettings } from './src/features/settings/settingsStorage';
import { ThemeProvider } from './src/features/settings/ThemeProvider';
import { VersionsModal } from './src/features/versions/VersionsModal';
import type { ParagraphEdit } from './src/shared/docx/editBlock';
import { deleteBlock, editParagraph, getBlockDetails } from './src/shared/docx/editBlock';
import type { ImageBlockEdit } from './src/shared/docx/imageBlock';
import { editImageBlock } from './src/shared/docx/imageBlock';
import type { InsertContent } from './src/shared/docx/insertContent';
import { insertContent } from './src/shared/docx/insertContent';
import { createPreviewBase64 } from './src/shared/docx/previewMarkers';
import { base64ToBytes } from './src/shared/encoding/base64';
import { DialogHost } from './src/shared/ui/DialogHost';
import { showNotice } from './src/shared/ui/dialogRequests';
import { useErrorDialog } from './src/shared/ui/errorDialogContext';
import { ErrorDialogProvider } from './src/shared/ui/ErrorDialogProvider';
import { LoadingOverlay } from './src/shared/ui/LoadingOverlay';
import { useTheme } from './src/shared/ui/themeContext';
import { useKeyboardHeight } from './src/shared/ui/useKeyboardHeight';

const BOTTOM_SAFE_PADDING = 24;
const EMPTY_SEARCH_RESULT: SearchResult = { total: 0, current: 0 };

interface ActiveDocument {
  entry: LibraryDocument;
  source: DocumentSource;
  data: Uint8Array;
  savedData: Uint8Array;
  openedRecoveryCreatedAt?: number;
}

/** Shows a message on the loading overlay, or hides it (null) while a prompt is open. */
type ShowProgress = (message: string | null) => void;

export default function App() {
  return (
	<ThemeProvider>
	  <ErrorDialogProvider>
		<NottingApp />
		<DialogHost />
	  </ErrorDialogProvider>
	</ThemeProvider>
  );
}

function NottingApp() {
  const { theme } = useTheme();
  const { showError } = useErrorDialog();
  const isKeyboardOpen = useKeyboardHeight() > 0;
  const viewerRef = useRef<DocumentViewerHandle>(null);
  const [documents, setDocuments] = useState<LibraryDocument[]>([]);
  const [activeDocument, setActiveDocument] = useState<ActiveDocument | null>(null);
  const [undoStack, setUndoStack] = useState<UndoEntry[]>([]);
  const [redoStack, setRedoStack] = useState<UndoEntry[]>([]);
  const [previewBase64, setPreviewBase64] = useState<string | null>(null);
  const [focusBlockIndex, setFocusBlockIndex] = useState<number | null>(null);
  const [selection, setSelection] = useState<BlockSelection | null>(null);
  const [draft, setDraft] = useState<ViewerDraft | null>(null);
  const [searchQuery, setSearchQuery] = useState<string | null>(null);
  const [searchResult, setSearchResult] = useState<SearchResult>(EMPTY_SEARCH_RESULT);
  const [isLibraryVisible, setIsLibraryVisible] = useState(false);
  const [isVersionsVisible, setIsVersionsVisible] = useState(false);
  const [isBusy, setIsBusy] = useState(false);
  const [busyMessage, setBusyMessage] = useState<string | null>(null);
  const [hasSessionRecovery, setHasSessionRecovery] = useState(false);
  // Creation time of the earlier unsaved copy the user chose to keep while saving the previous version.
  const [keptRecoveryCreatedAt, setKeptRecoveryCreatedAt] = useState<number | null>(null);
  // Null until the settings are read, so the library does not flash before the first-launch screen.
  const [showPermissionsIntro, setShowPermissionsIntro] = useState<boolean | null>(null);
  // Hidden until the settings are read, so a closed hint never flashes on start.
  const [showTapHint, setShowTapHint] = useState(false);
  // Height of the action panel chosen with its handle; null uses the default.
  const [actionPanelHeight, setActionPanelHeight] = useState<number | null>(null);
  // Id of the document whose recovery copy was written in this session (the app went to the background).
  const sessionRecoveryRef = useRef<string | null>(null);
  // Changes the user chose to discard; they stay in state until the next document opens and must not be recovered.
  const discardedDataRef = useRef<Uint8Array | null>(null);
  // Id of the open document whose thumbnail must be captured once its preview is rendered.
  const pendingThumbnailRef = useRef<string | null>(null);

  // Undo restores older data, so comparing references tells whether the current state is the saved one.
  const hasChanges = activeDocument !== null && activeDocument.data !== activeDocument.savedData;
  // The previous version is open while an unsaved copy from an earlier session waits in the library.
  const hasPendingRecovery =
	activeDocument !== null &&
	activeDocument.source === 'original' &&
	activeDocument.entry.recovery !== undefined &&
	activeDocument.entry.recovery.createdAt !== keptRecoveryCreatedAt &&
	!hasSessionRecovery;
  const canSave = hasChanges || activeDocument?.source === 'recovery' || hasPendingRecovery;

  /**
   * Runs a task while the screen is blocked. The task decides when to show a progress message.
   */
  const runTask = async <T,>(
	errorTitle: string,
	task: (showProgress: ShowProgress) => Promise<T>,
  ): Promise<T | undefined> => {
	setIsBusy(true);
	try {
	  return await task(setBusyMessage);
	} catch (error) {
	  showError(errorTitle, error);
	  return undefined;
	} finally {
	  setBusyMessage(null);
	  setIsBusy(false);
	}
  };

  const refreshDocuments = async () => {
	setDocuments(await listLibraryDocuments());
  };

  /**
   * Reloads the list and the entry of the open document after its recovery copy changed outside a task.
   */
  const refreshAfterRecoveryChange = async (documentId: string) => {
	const list = await listLibraryDocuments();
	setDocuments(list);
	const fresh = list.find((document) => document.id === documentId);
	if (fresh) {
	  updateOpenEntry(fresh);
	}
  };

  useEffect(() => {
	readSettings()
	  .then((settings) => {
		setShowPermissionsIntro(!settings.hasSeenPermissionsIntro);
		setShowTapHint(!settings.hasDismissedTapHint);
		setActionPanelHeight(settings.actionPanelHeight);
	  })
	  .catch((error: unknown) => {
		console.warn('Could not read the settings.', error);
		setShowPermissionsIntro(false);
	  });
	runTask('Não foi possível carregar os documentos', async (showProgress) => {
	  showProgress('Carregando documentos…');
	  await refreshDocuments();
	});
  }, []);

  const handlePermissionsDone = () => {
	setShowPermissionsIntro(false);
	updateSettings({ hasSeenPermissionsIntro: true }).catch((error: unknown) =>
	  console.warn('Could not save the permissions intro flag.', error),
	);
  };

  const handleDismissTapHint = () => {
	setShowTapHint(false);
	updateSettings({ hasDismissedTapHint: true }).catch((error: unknown) =>
	  console.warn('Could not save the tap hint flag.', error),
	);
  };

  const handleActionPanelHeightChange = (height: number) => {
	setActionPanelHeight(height);
	updateSettings({ actionPanelHeight: height }).catch((error: unknown) =>
	  console.warn('Could not save the action panel height.', error),
	);
  };

  const activeData = activeDocument?.data ?? null;
  const loadBlockDetails = useCallback(
	(blockIndex: number) =>
	  activeData ? getBlockDetails(activeData, blockIndex) : Promise.reject(new Error('No document is open.')),
	[activeData],
  );

  const closeSearch = () => {
	setSearchQuery(null);
	setSearchResult(EMPTY_SEARCH_RESULT);
  };

  const updateOpenEntry = (entry: LibraryDocument) =>
	setActiveDocument((current) => (current && current.entry.id === entry.id ? { ...current, entry } : current));

  /**
   * Captures the first page of the open preview as the document thumbnail. A failure only keeps the old picture.
   */
  const updateThumbnail = async (entry: LibraryDocument): Promise<LibraryDocument> => {
	const viewer = viewerRef.current;
	if (!viewer) {
	  return entry;
	}
	try {
	  const base64 = await viewer.captureThumbnail();
	  return await saveDocumentThumbnail(entry, base64ToBytes(base64));
	} catch (error) {
	  console.warn('Could not update the document thumbnail.', error);
	  return entry;
	}
  };

  const handleRendered = () => {
	const entry = activeDocument?.entry;
	if (!entry || pendingThumbnailRef.current !== entry.id) {
	  return;
	}
	pendingThumbnailRef.current = null;
	updateThumbnail(entry)
	  .then(async (updated) => {
		if (updated !== entry) {
		  updateOpenEntry(updated);
		  await refreshDocuments();
		}
	  })
	  .catch((error: unknown) => console.warn('Could not refresh the document list.', error));
  };

  const showDocument = (
	entry: LibraryDocument,
	data: Uint8Array,
	preview: string,
	options: { source?: DocumentSource; refreshThumbnail?: boolean } = {},
  ) => {
	const source = options.source ?? 'original';
	clearSessionRecovery();
	setKeptRecoveryCreatedAt(null);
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
	setDraft(null);
	setUndoStack([]);
	setRedoStack([]);
	closeSearch();
	setIsLibraryVisible(false);
	setIsVersionsVisible(false);
	// The thumbnail shows the saved version, never an unsaved recovery copy.
	const needsThumbnail = source === 'original' && (options.refreshThumbnail === true || !entry.thumbnail);
	pendingThumbnailRef.current = needsThumbnail ? entry.id : null;
  };

  const closeDocument = () => {
	clearSessionRecovery();
	discardedDataRef.current = null;
	pendingThumbnailRef.current = null;
	setActiveDocument(null);
	setPreviewBase64(null);
	setFocusBlockIndex(null);
	setSelection(null);
	setDraft(null);
	setUndoStack([]);
	setRedoStack([]);
	closeSearch();
	setIsLibraryVisible(false);
	setIsVersionsVisible(false);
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
   * asks first. Returns the saved entry, or null when the user gives up. `discardRecovery` also deletes an unsaved
   * copy left by an earlier session.
   */
  const saveActiveDocument = async (
	showProgress?: ShowProgress,
	options: { discardRecovery?: boolean } = {},
  ): Promise<LibraryDocument | null> => {
	if (!activeDocument) {
	  return null;
	}
	const { entry, data, source } = activeDocument;
	if (source === 'recovery' && !(await confirmReplaceWithRecovery(entry.name, entry.updatedAt))) {
	  return null;
	}
	showProgress?.('Salvando…');
	let saved = await saveLibraryDocument(entry, data);
	if (source === 'recovery' || sessionRecoveryRef.current === entry.id || options.discardRecovery === true) {
	  saved = (await discardRecoveryCopy(saved)) ?? saved;
	}
	clearSessionRecovery();
	pendingThumbnailRef.current = null;
	saved = await updateThumbnail(saved);
	setActiveDocument({ entry: saved, source: 'original', data, savedData: data });
	await refreshDocuments();
	return saved;
  };

  /**
   * Asks what to do with unsaved changes. Returns false when the user wants to keep editing.
   */
  const resolveUnsavedChanges = async (showProgress?: ShowProgress): Promise<boolean> => {
	if (!activeDocument) {
	  return true;
	}
	if (hasChanges) {
	  const choice = await askUnsavedChanges(activeDocument.entry.name);
	  if (choice === 'cancel') {
		return false;
	  }
	  if (choice === 'save') {
		return (await saveActiveDocument(showProgress)) !== null;
	  }
	  discardedDataRef.current = activeDocument.data;
	}
	await cleanUpSessionRecovery(activeDocument);
	return true;
  };

  const handleUpload = () =>
	runTask('Não foi possível enviar o documento', async (showProgress) => {
	  if (!(await resolveUnsavedChanges(showProgress))) {
		return;
	  }
	  showProgress(null);
	  const picked = await pickDocument();
	  if (!picked) {
		return;
	  }
	  showProgress('Abrindo documento…');
	  const preview = await createPreviewBase64(picked.data);

	  const existing = findDocumentByName(await listLibraryDocuments(), picked.name);
	  let entry: LibraryDocument;
	  if (existing) {
		showProgress(null);
		const choice = await askDuplicateDocument(existing.name);
		if (choice === 'cancel') {
		  return;
		}
		showProgress('Abrindo documento…');
		entry =
		  choice === 'replace'
			? await saveLibraryDocument(existing, picked.data)
			: await addLibraryDocument(picked.name, picked.data);
	  } else {
		entry = await addLibraryDocument(picked.name, picked.data);
	  }

	  await refreshDocuments();
	  showDocument(entry, picked.data, preview, { refreshThumbnail: true });
	});

  const openVersionInTask = async (entry: LibraryDocument, source: DocumentSource, showProgress: ShowProgress) => {
	const isOpen = activeDocument?.entry.id === entry.id;
	// The copy written in this session holds the edits that are already on the screen.
	const isOwnSessionCopy = isOpen && source === 'recovery' && sessionRecoveryRef.current === entry.id;
	if ((isOpen && activeDocument?.source === source) || isOwnSessionCopy) {
	  setIsLibraryVisible(false);
	  return;
	}
	if (!(await resolveUnsavedChanges(showProgress))) {
	  return;
	}
	showProgress('Abrindo documento…');
	const current = (await listLibraryDocuments()).find((document) => document.id === entry.id);
	if (!current) {
	  throw new Error(`"${entry.name}" is no longer in the document library.`);
	}
	const data = source === 'recovery' ? await readRecoveryCopy(current) : await readLibraryDocument(current);
	showDocument(current, data, await createPreviewBase64(data), { source });
	await refreshDocuments();
  };

  const openVersion = (entry: LibraryDocument, source: DocumentSource) =>
	runTask('Não foi possível abrir o documento', (showProgress) => openVersionInTask(entry, source, showProgress));

  // A document with an unsaved copy has two versions, so the user picks one instead of silently getting the old one.
  const handleOpenDocument = (entry: LibraryDocument) =>
	runTask('Não foi possível abrir o documento', async (showProgress) => {
	  let source: DocumentSource = 'original';
	  if (entry.recovery && activeDocument?.entry.id !== entry.id) {
		const choice = await askWhichVersion(entry.name, entry.recovery.createdAt, entry.updatedAt);
		if (choice === 'cancel') {
		  return;
		}
		source = choice;
	  }
	  await openVersionInTask(entry, source, showProgress);
	});

  const handleOpenRecovery = (entry: LibraryDocument) => openVersion(entry, 'recovery');

  const handleDiscardRecovery = (entry: LibraryDocument) =>
	runTask('Não foi possível descartar a cópia', async (showProgress) => {
	  if (!entry.recovery || !(await confirmDiscardRecovery(entry.name, entry.recovery.createdAt))) {
		return;
	  }
	  showProgress('Descartando cópia…');
	  const updated = await discardRecoveryCopy(entry);
	  if (updated) {
		updateOpenEntry(updated);
	  }
	  await refreshDocuments();
	});

  const handleDeleteDocument = (entry: LibraryDocument) =>
	runTask('Não foi possível excluir o documento', async (showProgress) => {
	  if (!(await confirmDeleteDocument(entry.name, entry.recovery !== undefined))) {
		return;
	  }
	  showProgress('Excluindo documento…');
	  await deleteLibraryDocument(entry);
	  await refreshDocuments();
	});

  const handleTogglePinned = (entry: LibraryDocument) =>
	runTask('Não foi possível fixar o documento', async () => {
	  updateOpenEntry(await setDocumentPinned(entry, !entry.pinned));
	  await refreshDocuments();
	});

  /**
   * Shows a new state of the open document and records the previous one for undo. A new edit clears redo.
   */
  const applyEdit = async (previousData: Uint8Array, data: Uint8Array, focusIndex: number, undoFocusIndex: number) => {
	const preview = await createPreviewBase64(data);
	setUndoStack((stack) => pushUndoEntry(stack, { data: previousData, focusBlockIndex: undoFocusIndex }));
	setRedoStack([]);
	setActiveDocument((current) => current && { ...current, data });
	setPreviewBase64(preview);
	setFocusBlockIndex(focusIndex);
	setSelection(null);
	setDraft(null);
  };

  const handleInsert = (content: InsertContent) => {
	if (!activeDocument || !selection) {
	  return;
	}
	const { data } = activeDocument;
	const { blockIndex } = selection;
	runTask('Não foi possível inserir o conteúdo', async (showProgress) => {
	  showProgress('Inserindo…');
	  const result = await insertContent(data, { ...content, blockIndex });
	  await applyEdit(data, result.data, result.firstInsertedIndex, blockIndex);
	});
  };

  const handleEditBlock = (edit: ParagraphEdit) => {
	if (!activeDocument || !selection) {
	  return;
	}
	const { data } = activeDocument;
	const { blockIndex } = selection;
	runTask('Não foi possível editar o parágrafo', async (showProgress) => {
	  showProgress('Aplicando edição…');
	  const result = await editParagraph(data, blockIndex, edit);
	  await applyEdit(data, result.data, result.focusIndex, blockIndex);
	});
  };

  const handleEditImage = (edit: ImageBlockEdit) => {
	if (!activeDocument || !selection) {
	  return;
	}
	const { data } = activeDocument;
	const { blockIndex } = selection;
	runTask('Não foi possível editar a imagem', async (showProgress) => {
	  showProgress('Aplicando edição…');
	  const result = await editImageBlock(data, blockIndex, edit);
	  await applyEdit(data, result.data, result.focusIndex, blockIndex);
	});
  };

  const handleDeleteBlock = () => {
	if (!activeDocument || !selection) {
	  return;
	}
	const { data } = activeDocument;
	const { blockIndex } = selection;
	runTask('Não foi possível excluir o bloco', async (showProgress) => {
	  showProgress('Excluindo bloco…');
	  const result = await deleteBlock(data, blockIndex);
	  await applyEdit(data, result.data, result.focusIndex, blockIndex);
	});
  };

  /**
   * Undo and redo move states between the two stacks, so the user can go back and forth.
   */
  const moveInHistory = (direction: 'undo' | 'redo') => {
	if (!activeDocument) {
	  return;
	}
	const isUndo = direction === 'undo';
	const { stack, entry } = popUndoEntry(isUndo ? undoStack : redoStack);
	if (!entry) {
	  return;
	}
	const currentState: UndoEntry = { data: activeDocument.data, focusBlockIndex: entry.focusBlockIndex };
	runTask(isUndo ? 'Não foi possível desfazer' : 'Não foi possível refazer', async (showProgress) => {
	  showProgress(isUndo ? 'Desfazendo…' : 'Refazendo…');
	  const preview = await createPreviewBase64(entry.data);
	  if (isUndo) {
		setUndoStack(stack);
		setRedoStack((redo) => pushUndoEntry(redo, currentState));
	  } else {
		setRedoStack(stack);
		setUndoStack((undo) => pushUndoEntry(undo, currentState));
	  }
	  setActiveDocument((current) => current && { ...current, data: entry.data });
	  setPreviewBase64(preview);
	  setFocusBlockIndex(entry.focusBlockIndex);
	  setSelection(null);
	  setDraft(null);
	});
  };

  const handleSave = () =>
	runTask('Não foi possível salvar o documento', async (showProgress) => {
	  const recovery = activeDocument?.entry.recovery;
	  if (!activeDocument || !hasPendingRecovery || !recovery) {
		await saveActiveDocument(showProgress);
		return;
	  }
	  const { entry } = activeDocument;
	  const choice = await askPendingRecoveryOnSave(entry.name, recovery.createdAt, hasChanges);
	  if (choice === 'openCopy') {
		await openVersionInTask(entry, 'recovery', showProgress);
	  } else if (choice === 'discardCopy') {
		showProgress('Descartando cópia…');
		const updated = await discardRecoveryCopy(entry);
		if (updated) {
		  updateOpenEntry(updated);
		}
		await refreshDocuments();
	  } else if (choice === 'saveAndDiscard' || choice === 'saveAndKeep') {
		const saved = await saveActiveDocument(showProgress, { discardRecovery: choice === 'saveAndDiscard' });
		if (saved && choice === 'saveAndKeep') {
		  setKeptRecoveryCreatedAt(recovery.createdAt);
		}
	  }
	});

  const handleSaveAs = () => {
	if (!activeDocument) {
	  return;
	}
	runTask('Não foi possível salvar o documento', async (showProgress) => {
	  const fileName = buildEditedFileName(activeDocument.entry.name);
	  const savedUri = await saveDocumentAs(fileName, activeDocument.data);
	  if (savedUri) {
		const isSavedInApp = (await saveActiveDocument(showProgress)) !== null;
		// Not awaited: the loading overlay closes while the message is shown.
		void showNotice({
		  tone: 'success',
		  icon: '✅',
		  title: 'Documento salvo',
		  subject: fileName,
		  message: isSavedInApp
			? 'Salvo na pasta escolhida e no Notting.'
			: 'Salvo na pasta escolhida. A versão anterior no Notting não foi alterada.',
		});
	  }
	});
  };

  const handleShare = () => {
	if (!activeDocument) {
	  return;
	}
	runTask('Não foi possível compartilhar o documento', async (showProgress) => {
	  showProgress('Preparando para compartilhar…');
	  await shareDocument(buildEditedFileName(activeDocument.entry.name), activeDocument.data);
	});
  };

  const handleExportPdf = () => {
	if (!activeDocument) {
	  return;
	}
	const fileName = toPdfFileName(activeDocument.entry.name);
	runTask('Não foi possível exportar o PDF', async (showProgress) => {
	  const viewer = viewerRef.current;
	  if (!viewer) {
		throw new Error('The document preview is not available.');
	  }
	  showProgress('Gerando PDF…');
	  const pages = await viewer.exportHtml();
	  const pdf = await createPdf(pages.html, pages.widthPt, pages.heightPt);
	  showProgress(null);
	  const destination = await askPdfDestination(fileName);
	  if (destination === 'save') {
		if (await saveDocumentAs(fileName, pdf, PDF_FORMAT)) {
		  void showNotice({ tone: 'success', icon: '✅', title: 'PDF salvo', subject: fileName, message: 'Salvo na pasta escolhida.' });
		}
	  } else if (destination === 'share') {
		showProgress('Preparando para compartilhar…');
		await shareDocument(fileName, pdf, PDF_FORMAT);
	  }
	});
  };

  const handleRestoreVersion = (version: DocumentVersion) => {
	if (!activeDocument) {
	  return;
	}
	const { entry } = activeDocument;
	runTask('Não foi possível restaurar a versão', async (showProgress) => {
	  if (!(await confirmRestoreVersion(entry.name, version.savedAt))) {
		return;
	  }
	  setIsVersionsVisible(false);
	  // Read first: saving pending changes adds a version and may remove the oldest one.
	  const data = await readDocumentVersion(entry, version);
	  if (!(await resolveUnsavedChanges(showProgress))) {
		return;
	  }
	  showProgress('Restaurando versão…');
	  const restored = await saveLibraryDocument(entry, data);
	  showDocument(restored, data, await createPreviewBase64(data), { refreshThumbnail: true });
	  await refreshDocuments();
	});
  };

  const handleToggleSearch = () => {
	if (searchQuery === null) {
	  setSearchQuery('');
	} else {
	  closeSearch();
	}
  };

  const handleCancelSelection = () => {
	setSelection(null);
	setDraft(null);
  };

  const handleClose = () =>
	runTask('Não foi possível fechar o documento', async (showProgress) => {
	  if (!(await resolveUnsavedChanges(showProgress))) {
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
	if (isVersionsVisible) {
	  setIsVersionsVisible(false);
	} else if (isLibraryVisible) {
	  setIsLibraryVisible(false);
	} else if (selection) {
	  handleCancelSelection();
	} else if (searchQuery !== null) {
	  closeSearch();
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
	// The process often survives in the background, so the list and the open entry must show the new copy state.
	task
	  .then(() => refreshAfterRecoveryChange(current.entry.id))
	  .catch((error: unknown) => console.warn('Could not update the recovery copy.', error));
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
	<View style={[styles.root, { backgroundColor: theme.colors.background }]}>
	  <StatusBar style={theme.scheme === 'dark' ? 'light' : 'dark'} />
	  {activeDocument && previewBase64 ? (
		<KeyboardAvoidingView style={styles.editor} behavior="padding">
		  <EditorToolbar
			fileName={activeDocument.entry.name}
			hasChanges={hasChanges}
			canSave={canSave}
			canUndo={undoStack.length > 0}
			canRedo={redoStack.length > 0}
			isSearching={searchQuery !== null}
			versionCount={activeDocument.entry.versions?.length ?? 0}
			isBusy={isBusy}
			onUndo={() => moveInHistory('undo')}
			onRedo={() => moveInHistory('redo')}
			onToggleSearch={handleToggleSearch}
			onOpenLibrary={() => setIsLibraryVisible(true)}
			onSave={handleSave}
			onSaveAs={handleSaveAs}
			onShare={handleShare}
			onExportPdf={handleExportPdf}
			onOpenVersions={() => setIsVersionsVisible(true)}
			onClose={handleClose}
		  />
		  {searchQuery !== null && (
			<SearchBar
			  query={searchQuery}
			  total={searchResult.total}
			  current={searchResult.current}
			  onChangeQuery={setSearchQuery}
			  onStep={(delta) => viewerRef.current?.searchStep(delta)}
			  onClose={closeSearch}
			/>
		  )}
		  {/* While typing, every line of the screen goes to the document and the text being written. */}
		  {!isKeyboardOpen && <DocumentStatusBanner messages={statusMessages} />}
		  <DocumentViewer
			ref={viewerRef}
			previewBase64={previewBase64}
			focusBlockIndex={focusBlockIndex}
			hasSelection={selection !== null}
			draft={draft}
			searchQuery={searchQuery}
			onSearchResult={setSearchResult}
			onBlockSelected={setSelection}
			onRendered={handleRendered}
			onError={(message) =>
			  showError(
				'Não foi possível exibir o documento',
				new Error(message),
				'O Notting não conseguiu mostrar este documento. Ele pode estar danificado ou usar um recurso do Word que ainda não é suportado.',
			  )
			}
		  />
		  <BlockActionPanel
			selection={selection}
			isBusy={isBusy}
			showHint={showTapHint}
			onDismissHint={handleDismissTapHint}
			loadBlockDetails={loadBlockDetails}
			onDraftChange={setDraft}
			onInsert={handleInsert}
			onEdit={handleEditBlock}
			onEditImage={handleEditImage}
			onDelete={handleDeleteBlock}
			onCancel={handleCancelSelection}
			height={actionPanelHeight}
			onHeightChange={handleActionPanelHeightChange}
		  />
		  <DocumentLibraryModal
			visible={isLibraryVisible}
			documents={documents}
			activeDocumentId={activeDocument.entry.id}
			activeSource={activeDocument.source}
			isBusy={isBusy}
			busyMessage={busyMessage}
			onOpen={handleOpenDocument}
			onOpenRecovery={handleOpenRecovery}
			onTogglePinned={handleTogglePinned}
			onUpload={handleUpload}
			onClose={() => setIsLibraryVisible(false)}
		  />
		  <VersionsModal
			visible={isVersionsVisible}
			document={activeDocument.entry}
			isBusy={isBusy}
			onRestore={handleRestoreVersion}
			onClose={() => setIsVersionsVisible(false)}
		  />
		</KeyboardAvoidingView>
	  ) : showPermissionsIntro === null ? (
		<View style={styles.editor} />
	  ) : showPermissionsIntro ? (
		<PermissionsScreen onDone={handlePermissionsDone} />
	  ) : (
		<LibraryScreen
		  documents={documents}
		  isBusy={isBusy}
		  onUpload={handleUpload}
		  onOpen={handleOpenDocument}
		  onOpenRecovery={handleOpenRecovery}
		  onTogglePinned={handleTogglePinned}
		  onDiscardRecovery={handleDiscardRecovery}
		  onDelete={handleDeleteDocument}
		/>
	  )}
	  <LoadingOverlay message={busyMessage} />
	</View>
  );
}

const styles = StyleSheet.create({
  root: {
	flex: 1,
	paddingTop: NativeStatusBar.currentHeight ?? 0,
	paddingBottom: BOTTOM_SAFE_PADDING,
  },
  editor: {
	flex: 1,
  },
});
