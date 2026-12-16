import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Keyboard,
  PanResponder,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';
import type { AccessibilityActionEvent } from 'react-native';

import type { BlockDetails, BlockRestriction, ParagraphEdit } from '../../shared/docx/editBlock';
import type { ImageBlockEdit } from '../../shared/docx/imageBlock';
import type { InsertContent, InsertPosition, TextPlacement } from '../../shared/docx/insertContent';
import type { HighlightColor, ParagraphAlignment, TextStyle } from '../../shared/docx/textParagraph';
import { ActionMenu } from '../../shared/ui/ActionMenu';
import type { ButtonVariant } from '../../shared/ui/AppButton';
import { AppButton } from '../../shared/ui/AppButton';
import { Dismissible } from '../../shared/ui/Dismissible';
import { useErrorDialog } from '../../shared/ui/errorDialogContext';
import { IconButton } from '../../shared/ui/IconButton';
import { SegmentedControl } from '../../shared/ui/SegmentedControl';
import { Slider } from '../../shared/ui/Slider';
import { RADIUS, SPACING } from '../../shared/ui/theme';
import { useTheme } from '../../shared/ui/themeContext';
import { useKeyboardHeight } from '../../shared/ui/useKeyboardHeight';
import type { BlockSelection, DraftMode, ViewerDraft } from '../document-viewer/DocumentViewer';
import type { PreparedImage } from './adjustImage';
import { loadDocumentImage, prepareImage } from './adjustImage';
import type { ImageRotation } from './imageSizing';
import {
  clampImageWidthPercent,
  DEFAULT_IMAGE_WIDTH_PERCENT,
  fitWidthForTextBeside,
  MAX_IMAGE_WIDTH_PERCENT,
  MIN_IMAGE_WIDTH_PERCENT,
  rotateClockwise,
  toImageWidthRatio,
} from './imageSizing';
import {
  clampPanelHeight,
  DEFAULT_PANEL_HEIGHT,
  dragPanelHeight,
  getMaxPanelHeight,
  PANEL_HEIGHT_STEP,
} from './panelHeight';
import type { ImageSource, SourceImage } from './pickImage';
import { pickImage } from './pickImage';

interface BlockActionPanelProps {
  selection: BlockSelection | null;
  isBusy: boolean;
  /** Shows the "tap an empty line" hint while nothing is selected. */
  showHint: boolean;
  onDismissHint: () => void;
  loadBlockDetails: (blockIndex: number) => Promise<BlockDetails>;
  onDraftChange: (draft: ViewerDraft | null) => void;
  onInsert: (content: InsertContent) => void;
  onEdit: (edit: ParagraphEdit) => void;
  /** Edits an image block: the picture and the text attached to it. */
  onEditImage: (edit: ImageBlockEdit) => void;
  onDelete: () => void;
  onCancel: () => void;
  /** Height chosen by the user for the scrollable part, or null for the default. */
  height: number | null;
  /** Called when the user lets go of the resize handle. */
  onHeightChange: (height: number) => void;
}

const DRAFT_DELAY_MS = 300;

const TEXT_COLORS: (string | null)[] = [null, 'C62828', '1565C0', '2E7D32', 'EF6C00', '6A1B9A'];

const HIGHLIGHTS: { value: HighlightColor | null; swatch: string | null }[] = [
  { value: null, swatch: null },
  { value: 'yellow', swatch: '#FFFF00' },
  { value: 'green', swatch: '#00FF00' },
  { value: 'cyan', swatch: '#00FFFF' },
  { value: 'magenta', swatch: '#FF00FF' },
];

const RESTRICTION_MESSAGES: Record<BlockRestriction, string> = {
  table: 'Tabelas não podem ser editadas aqui. Você pode excluir a tabela ou inserir conteúdo antes ou depois dela.',
  contentControl: 'Este bloco é um campo de formulário do Word e não pode ser editado aqui.',
  sectionBreak: 'Este parágrafo marca uma quebra de seção do Word e não pode ser excluído.',
};

const EMPTY_STYLE: TextStyle = { bold: false, color: null, highlight: null };

function isSameStyle(first: TextStyle, second: TextStyle): boolean {
  return (
	(first.bold === true) === (second.bold === true) &&
	(first.color ?? null) === (second.color ?? null) &&
	(first.highlight ?? null) === (second.highlight ?? null)
  );
}

// The first tap leaves the document default (usually left) and centers the text.
const NEXT_TEXT_ALIGNMENT: Record<ParagraphAlignment, ParagraphAlignment> = {
  left: 'center',
  center: 'right',
  right: 'left',
};

const TEXT_ALIGNMENT_LABELS: Record<ParagraphAlignment, string> = {
  left: 'à esquerda',
  center: 'centralizado',
  right: 'à direita',
};

const IMAGE_ALIGNMENT_OPTIONS: { value: ParagraphAlignment; label: string }[] = [
  { value: 'left', label: '← Esq.' },
  { value: 'center', label: 'Centro' },
  { value: 'right', label: 'Dir. →' },
];

// With the text beside it, the image floats on one side of the page: there is no center.
const FLOATING_IMAGE_ALIGNMENT_OPTIONS = IMAGE_ALIGNMENT_OPTIONS.filter((option) => option.value !== 'center');

const TEXT_PLACEMENT_OPTIONS: { value: TextPlacement; label: string }[] = [
  { value: 'below', label: '⬇ Abaixo' },
  { value: 'above', label: '⬆ Acima' },
  { value: 'beside', label: '↔ Ao lado' },
];

const POSITION_OPTIONS: { value: InsertPosition; icon: string; label: string }[] = [
  { value: 'before', icon: '⬆', label: 'Inserir antes' },
  { value: 'after', icon: '⬇', label: 'Inserir depois' },
];

const ALIGNMENT_ICON_BARS = [18, 11, 18, 11];

const ALIGNMENT_ICON_JUSTIFY: Record<ParagraphAlignment, 'flex-start' | 'center' | 'flex-end'> = {
  left: 'flex-start',
  center: 'center',
  right: 'flex-end',
};

export function BlockActionPanel({
  selection,
  isBusy,
  showHint,
  onDismissHint,
  loadBlockDetails,
  onDraftChange,
  onInsert,
  onEdit,
  onEditImage,
  onDelete,
  onCancel,
  height,
  onHeightChange,
}: BlockActionPanelProps) {
  const { theme } = useTheme();
  const { colors, status } = theme;
  const { showError } = useErrorDialog();
  const { height: windowHeight } = useWindowDimensions();
  const keyboardHeight = useKeyboardHeight();
  // Height while the handle is being dragged; null shows the saved height.
  const [dragHeight, setDragHeight] = useState<number | null>(null);
  const maxPanelHeight = getMaxPanelHeight(windowHeight, keyboardHeight);
  const panelHeight = clampPanelHeight(dragHeight ?? height ?? DEFAULT_PANEL_HEIGHT, maxPanelHeight);
  // The responder is created once; it reads the latest values from here.
  const resizeRef = useRef({ maxPanelHeight, renderedHeight: 0, startHeight: 0, currentHeight: 0, onHeightChange });
  resizeRef.current.maxPanelHeight = maxPanelHeight;
  resizeRef.current.onHeightChange = onHeightChange;
  const blockIndex = selection?.blockIndex ?? null;
  // Tapping the same block again keeps what was typed; a different spot starts over.
  const selectionKey = selection
	? `${selection.blockIndex}|${selection.isBlank ? 'blank' : 'block'}|${selection.position ?? ''}`
	: null;

  const [mode, setMode] = useState<DraftMode>('insert');
  const [position, setPosition] = useState<InsertPosition>('after');
  const [text, setText] = useState('');
  const [textStyle, setTextStyle] = useState<TextStyle>(EMPTY_STYLE);
  // null keeps the alignment of the document style.
  const [textAlignment, setTextAlignment] = useState<ParagraphAlignment | null>(null);
  const [textPlacement, setTextPlacement] = useState<TextPlacement>('below');
  const [isStyleOpen, setIsStyleOpen] = useState(false);
  const [isAttachMenuOpen, setIsAttachMenuOpen] = useState(false);
  const [showAllActions, setShowAllActions] = useState(false);
  const [sourceImage, setSourceImage] = useState<SourceImage | null>(null);
  const [rotation, setRotation] = useState<ImageRotation>(0);
  const [imageWidthPercent, setImageWidthPercent] = useState(DEFAULT_IMAGE_WIDTH_PERCENT);
  const [imageAlignment, setImageAlignment] = useState<ParagraphAlignment>('center');
  const [preparedImage, setPreparedImage] = useState<PreparedImage | null>(null);
  const [isPreparingImage, setIsPreparingImage] = useState(false);
  const [details, setDetails] = useState<BlockDetails | null>(null);
  const [isLoadingDetails, setIsLoadingDetails] = useState(false);
  const [editText, setEditText] = useState('');
  // When editing an image block: the picture of the document is shown as is until the user rotates, replaces or removes it.
  const [isOriginalImage, setIsOriginalImage] = useState(false);
  const [isImageRemoved, setIsImageRemoved] = useState(false);
  const [isLoadingImage, setIsLoadingImage] = useState(false);
  const imageRequestRef = useRef(0);
  const documentImageRequestRef = useRef(0);
  const inputRef = useRef<TextInput>(null);

  const imageDetails = mode === 'edit' ? (details?.image ?? null) : null;
  const isImageEdit = imageDetails !== null;

  // An empty line or the empty page area works like a text editor: the user just writes there.
  const isQuickWrite =
	selection !== null && (selection.isBlank === true || selection.position != null) && !showAllActions;
  const replaceBlank = isQuickWrite && selection?.isBlank === true;

  // A new spot starts a fresh action. Tapping an image opens it for editing.
  useEffect(() => {
	setMode(selection?.isImage === true ? 'edit' : 'insert');
	setPosition(selection?.position ?? 'after');
	setText('');
	setTextStyle(EMPTY_STYLE);
	setTextAlignment(null);
	setTextPlacement('below');
	setIsStyleOpen(false);
	setIsAttachMenuOpen(false);
	setShowAllActions(false);
	setSourceImage(null);
	setRotation(0);
	setImageWidthPercent(DEFAULT_IMAGE_WIDTH_PERCENT);
	setImageAlignment('center');
	setPreparedImage(null);
	setDetails(null);
	setEditText('');
  }, [selectionKey]);

  useEffect(() => {
	if (!isQuickWrite) {
	  return undefined;
	}
	// Waits for the panel to appear, then opens the keyboard on the new line.
	const timer = setTimeout(() => inputRef.current?.focus(), 150);
	return () => clearTimeout(timer);
  }, [selectionKey, isQuickWrite]);

  useEffect(() => {
	if (blockIndex === null || mode === 'insert' || details) {
	  return undefined;
	}
	let isCurrent = true;
	setIsLoadingDetails(true);
	loadBlockDetails(blockIndex)
	  .then((loaded) => {
		if (isCurrent) {
		  setDetails(loaded);
		  setEditText(loaded.text);
		}
	  })
	  .catch((error: unknown) => {
		if (isCurrent) {
		  setMode('insert');
		  showError('Não foi possível ler o trecho', error);
		}
	  })
	  .finally(() => {
		if (isCurrent) {
		  setIsLoadingDetails(false);
		}
	  });
	return () => {
	  isCurrent = false;
	};
  }, [blockIndex, mode, details, loadBlockDetails, showError]);

  // Editing starts from the current look of the paragraph; a new paragraph starts plain.
  useEffect(() => {
	if (mode === 'insert') {
	  setTextStyle(EMPTY_STYLE);
	  setTextAlignment(null);
	} else if (mode === 'edit' && details) {
	  setTextStyle(details.style);
	  setTextAlignment(details.alignment);
	}
  }, [mode, details]);

  // Editing an image starts from its current picture, size and position; leaving the image edit starts over.
  useEffect(() => {
	const requestId = ++documentImageRequestRef.current;
	setRotation(0);
	setSourceImage(null);
	setIsOriginalImage(false);
	setIsImageRemoved(false);
	setIsLoadingImage(false);
	if (!imageDetails) {
	  setImageWidthPercent(DEFAULT_IMAGE_WIDTH_PERCENT);
	  setImageAlignment('center');
	  setTextPlacement('below');
	  return;
	}
	setImageWidthPercent(clampImageWidthPercent(imageDetails.widthRatio * 100));
	setImageAlignment(imageDetails.alignment);
	setTextPlacement(imageDetails.textPlacement);
	if (!imageDetails.file) {
	  return;
	}
	setIsLoadingImage(true);
	loadDocumentImage(imageDetails.file)
	  .then((loaded) => {
		if (requestId === documentImageRequestRef.current) {
		  setIsOriginalImage(true);
		  setSourceImage(loaded);
		}
	  })
	  .catch(() => {
		// Without a preview the picture still stays in the document and can be resized, moved or replaced.
	  })
	  .finally(() => {
		if (requestId === documentImageRequestRef.current) {
		  setIsLoadingImage(false);
		}
	  });
  }, [imageDetails]);

  useEffect(() => {
	if (!sourceImage) {
	  imageRequestRef.current += 1;
	  setPreparedImage(null);
	  setIsPreparingImage(false);
	  return;
	}
	const requestId = ++imageRequestRef.current;
	setIsPreparingImage(true);
	prepareImage(sourceImage, rotation)
	  .then((prepared) => {
		if (requestId === imageRequestRef.current) {
		  setPreparedImage(prepared);
		}
	  })
	  .catch((error: unknown) => {
		if (requestId === imageRequestRef.current) {
		  setSourceImage(null);
		  showError('Não foi possível ajustar a imagem', error);
		}
	  })
	  .finally(() => {
		if (requestId === imageRequestRef.current) {
		  setIsPreparingImage(false);
		}
	  });
  }, [sourceImage, rotation, showError]);

  const draft = buildDraft();
  // draftKey captures every value used to build the draft, so the effect only runs when it changes.
  const draftKey = JSON.stringify(draft);
  useEffect(() => {
	const timer = setTimeout(() => onDraftChange(draft), DRAFT_DELAY_MS);
	return () => clearTimeout(timer);
  }, [draftKey, onDraftChange]);

  useEffect(() => () => onDraftChange(null), [onDraftChange]);

  const resizeResponder = useRef(
	PanResponder.create({
	  onStartShouldSetPanResponder: () => true,
	  onMoveShouldSetPanResponder: () => true,
	  onPanResponderTerminationRequest: () => false,
	  onPanResponderGrant: () => {
		const resize = resizeRef.current;
		// Starts from the height on the screen, which is smaller than the limit when the content is short.
		resize.startHeight = clampPanelHeight(resize.renderedHeight || DEFAULT_PANEL_HEIGHT, resize.maxPanelHeight);
		resize.currentHeight = resize.startHeight;
		setDragHeight(resize.startHeight);
	  },
	  onPanResponderMove: (_event, gesture) => {
		const resize = resizeRef.current;
		resize.currentHeight = dragPanelHeight(resize.startHeight, gesture.dy, resize.maxPanelHeight);
		setDragHeight(resize.currentHeight);
	  },
	  onPanResponderRelease: () => finishResize(),
	  onPanResponderTerminate: () => finishResize(),
	}),
  ).current;

  function finishResize() {
	setDragHeight(null);
	const resize = resizeRef.current;
	// A tap without dragging keeps the saved height (the panel may be shorter than it only because of its content).
	if (resize.currentHeight !== resize.startHeight) {
	  resize.onHeightChange(resize.currentHeight);
	}
  }

  const handleResizeAccessibilityAction = (event: AccessibilityActionEvent) => {
	const direction = event.nativeEvent.actionName === 'increment' ? -1 : event.nativeEvent.actionName === 'decrement' ? 1 : 0;
	if (direction !== 0) {
	  const start = clampPanelHeight(resizeRef.current.renderedHeight || panelHeight, maxPanelHeight);
	  onHeightChange(dragPanelHeight(start, direction * PANEL_HEIGHT_STEP, maxPanelHeight));
	}
  };

  function buildDraft(): ViewerDraft | null {
	if (blockIndex === null) {
	  return null;
	}
	if (mode === 'insert') {
	  if (!text.trim() && !preparedImage) {
		return null;
	  }
	  return {
		blockIndex,
		mode,
		position,
		text: text.trim() ? text : '',
		style: textStyle,
		imageUri: preparedImage?.draftUri ?? null,
		imageWidthRatio: toImageWidthRatio(imageWidthPercent),
		imageAlignment,
		textAlignment,
		textPlacement,
		replaceBlank,
	  };
	}
	if (!details) {
	  return null;
	}
	if (mode === 'edit') {
	  // Without a preview of the kept picture the draft would hide it, so the page stays as it is.
	  if (details.editRestriction || (isImageEdit && !isImageRemoved && !preparedImage)) {
		return null;
	  }
	  return {
		blockIndex,
		mode,
		position: 'after',
		text: editText,
		style: textStyle,
		imageUri: preparedImage?.draftUri ?? null,
		imageWidthRatio: toImageWidthRatio(imageWidthPercent),
		imageAlignment,
		textAlignment,
		textPlacement,
		linkedBlockIndex: imageDetails?.textBlockIndex ?? undefined,
	  };
	}
	return details.deleteRestriction ? null : { blockIndex, mode, position: 'after', text: '' };
  }

  if (!selection) {
	if (!showHint) {
	  return null;
	}
	return (
	  <Dismissible
		closeLabel="Fechar dica"
		onDismiss={onDismissHint}
		style={[styles.panel, styles.hintPanel, { backgroundColor: colors.surface, borderTopColor: colors.border }]}
	  >
		<Text style={[styles.hint, styles.flex, { color: colors.textSecondary }]}>
		  👆 Toque em uma linha em branco ou num espaço vazio da página para escrever ali. Toque em um parágrafo para
		  inserir, editar ou excluir.
		</Text>
	  </Dismissible>
	);
  }

  const handlePickImage = async (source: ImageSource) => {
	try {
	  const picked = await pickImage(source);
	  if (picked) {
		// Leaves room for the image options instead of the keyboard.
		inputRef.current?.blur();
		Keyboard.dismiss();
		documentImageRequestRef.current += 1;
		setIsLoadingImage(false);
		setIsOriginalImage(false);
		setIsImageRemoved(false);
		setRotation(0);
		setSourceImage(picked);
	  }
	} catch (error) {
	  showError('Não foi possível usar a imagem', error);
	}
  };

  const handleRemoveImage = () => {
	documentImageRequestRef.current += 1;
	setIsLoadingImage(false);
	setIsOriginalImage(false);
	setIsImageRemoved(isImageEdit);
	setSourceImage(null);
  };

  const handleTextPlacementChange = (next: TextPlacement) => {
	setTextPlacement(next);
	if (next === 'beside') {
	  setImageAlignment((current) => (current === 'center' ? 'left' : current));
	  setImageWidthPercent(fitWidthForTextBeside);
	}
  };

  // Insert and edit share the same writing tools; only the text being written differs.
  const composerText = mode === 'edit' ? editText : text;
  const setComposerText = mode === 'edit' ? setEditText : setText;
  const isTextBeside = textPlacement === 'beside' && composerText.trim().length > 0;

  const buildImage = (): InsertContent['image'] =>
	preparedImage
	  ? {
		  data: preparedImage.data,
		  extension: preparedImage.extension,
		  widthPx: preparedImage.widthPx,
		  heightPx: preparedImage.heightPx,
		  widthRatio: toImageWidthRatio(imageWidthPercent),
		  alignment: imageAlignment,
		}
	  : null;

  const handleInsert = () => {
	onInsert({
	  position,
	  text,
	  textStyle,
	  textAlignment: textAlignment ?? undefined,
	  textPlacement,
	  replaceBlank,
	  image: buildImage(),
	});
  };

  const isStyleChanged = details !== null && !isSameStyle(textStyle, details.style);
  const isAlignmentChanged = details !== null && textAlignment !== null && textAlignment !== details.alignment;

  // An image of the document is only written again when it was rotated or replaced.
  const isImageReplaced = isImageEdit && preparedImage !== null && (!isOriginalImage || rotation !== 0);
  const isImageWidthChanged =
	imageDetails !== null && imageWidthPercent !== clampImageWidthPercent(imageDetails.widthRatio * 100);
  const isImageAlignmentChanged = imageDetails !== null && imageAlignment !== imageDetails.alignment;
  const isTextPlacementChanged =
	imageDetails !== null && editText.trim().length > 0 && textPlacement !== imageDetails.textPlacement;
  const isImageChanged =
	isImageRemoved || isImageReplaced || isImageWidthChanged || isImageAlignmentChanged || isTextPlacementChanged;

  const handleEdit = () => {
	// Formatting is only sent when it changed, so a paragraph with mixed formatting keeps it.
	const formatting = {
	  textStyle: isStyleChanged ? textStyle : undefined,
	  textAlignment: isAlignmentChanged && textAlignment ? textAlignment : undefined,
	};
	if (isImageEdit) {
	  onEditImage({
		text: editText,
		...formatting,
		textPlacement,
		widthRatio: isImageWidthChanged ? toImageWidthRatio(imageWidthPercent) : undefined,
		alignment: isImageAlignmentChanged ? imageAlignment : undefined,
		replacement: isImageReplaced ? buildImage() : undefined,
		removeImage: isImageRemoved,
	  });
	  return;
	}
	onEdit({
	  text: editText,
	  ...formatting,
	  textPlacement,
	  image: buildImage(),
	});
  };

  const restriction = details ? (mode === 'edit' ? details.editRestriction : details.deleteRestriction) : null;
  const canInsert = !isBusy && !isPreparingImage && (text.trim().length > 0 || preparedImage !== null);
  const canEdit =
	!isBusy &&
	!isPreparingImage &&
	!isLoadingImage &&
	details !== null &&
	!details.editRestriction &&
	(editText !== details.text ||
	  isStyleChanged ||
	  isAlignmentChanged ||
	  (isImageEdit ? isImageChanged : preparedImage !== null));
  const canDelete = !isBusy && details !== null && !details.deleteRestriction;

  const highlightSwatch = HIGHLIGHTS.find((highlight) => highlight.value === (textStyle.highlight ?? null))?.swatch ?? null;
  const hasColorStyle = textStyle.color != null || textStyle.highlight != null;
  const sampleColor = textStyle.color ? `#${textStyle.color}` : highlightSwatch ? '#000000' : colors.text;

  const renderStylePicker = () => (
	<View style={[styles.styleCard, { borderColor: colors.border, backgroundColor: colors.surfaceAlt }]}>
	  <Text style={[styles.formatLabel, { color: colors.textMuted }]}>Cor do texto</Text>
	  <View style={styles.formatRow}>
		{TEXT_COLORS.map((color) => {
		  const isSelected = (textStyle.color ?? null) === color;
		  return (
			<Pressable
			  key={color ?? 'auto'}
			  accessibilityRole="button"
			  accessibilityLabel={color ? `Cor #${color}` : 'Cor automática'}
			  accessibilityState={{ selected: isSelected }}
			  onPress={() => setTextStyle((current) => ({ ...current, color }))}
			  style={[
				styles.swatch,
				{ backgroundColor: color ? `#${color}` : colors.surface, borderColor: isSelected ? colors.primary : colors.border },
				isSelected && styles.swatchSelected,
			  ]}
			>
			  {color ? null : <Text style={[styles.swatchLabel, { color: colors.text }]}>A</Text>}
			</Pressable>
		  );
		})}
	  </View>
	  <Text style={[styles.formatLabel, { color: colors.textMuted }]}>🖍 Marca-texto</Text>
	  <View style={styles.formatRow}>
		{HIGHLIGHTS.map((highlight) => {
		  const isSelected = (textStyle.highlight ?? null) === highlight.value;
		  return (
			<Pressable
			  key={highlight.value ?? 'none'}
			  accessibilityRole="button"
			  accessibilityLabel={highlight.value ? `Marca-texto ${highlight.value}` : 'Sem marca-texto'}
			  accessibilityState={{ selected: isSelected }}
			  onPress={() => setTextStyle((current) => ({ ...current, highlight: highlight.value }))}
			  style={[
				styles.swatch,
				{
				  backgroundColor: highlight.swatch ?? colors.surface,
				  borderColor: isSelected ? colors.primary : colors.border,
				},
				isSelected && styles.swatchSelected,
			  ]}
			>
			  {highlight.swatch ? null : <Text style={[styles.swatchLabel, { color: colors.textMuted }]}>∅</Text>}
			</Pressable>
		  );
		})}
	  </View>
	</View>
  );

  const renderTextAlignmentButton = () => {
	const shown = textAlignment ?? 'left';
	const current = textAlignment ? TEXT_ALIGNMENT_LABELS[textAlignment] : 'padrão do documento';
	return (
	  <Pressable
		accessibilityRole="button"
		accessibilityLabel={`Alinhamento do texto: ${current}. Toque para mudar.`}
		accessibilityState={{ selected: textAlignment !== null, disabled: isBusy }}
		disabled={isBusy}
		onPress={() => setTextAlignment((value) => NEXT_TEXT_ALIGNMENT[value ?? 'left'])}
		hitSlop={4}
		style={({ pressed }) => [
		  styles.alignButton,
		  {
			alignItems: ALIGNMENT_ICON_JUSTIFY[shown],
			backgroundColor: textAlignment ? colors.selection : colors.surfaceAlt,
			borderColor: textAlignment ? colors.primary : colors.border,
		  },
		  pressed && styles.pressed,
		]}
	  >
		{ALIGNMENT_ICON_BARS.map((barWidth, index) => (
		  <View key={index} style={[styles.alignBar, { width: barWidth, backgroundColor: colors.text }]} />
		))}
	  </Pressable>
	);
  };

  const renderPositionButtons = () => (
	<View style={[styles.positionGroup, { borderColor: colors.border }]}>
	  {POSITION_OPTIONS.map((option, index) => {
		const isSelected = position === option.value;
		return (
		  <Pressable
			key={option.value}
			accessibilityRole="button"
			accessibilityLabel={option.label}
			accessibilityState={{ selected: isSelected, disabled: isBusy }}
			disabled={isBusy}
			onPress={() => setPosition(option.value)}
			hitSlop={4}
			style={({ pressed }) => [
			  styles.positionButton,
			  index > 0 && { borderLeftWidth: 1, borderLeftColor: colors.border },
			  { backgroundColor: isSelected ? colors.selection : colors.surfaceAlt },
			  pressed && styles.pressed,
			]}
		  >
			<Text style={[styles.positionIcon, { color: isSelected ? colors.primary : colors.textSecondary }]}>
			  {option.icon}
			</Text>
		  </Pressable>
		);
	  })}
	</View>
  );

  const composerPlaceholder = isImageEdit
	? 'Texto da imagem (opcional)'
	: mode === 'edit'
	  ? 'Texto do parágrafo'
	  : isQuickWrite
		? 'Escreva aqui… (ou anexe uma foto 📎)'
		: 'Anotação (opcional se houver imagem)';

  const showPositionButtons = mode === 'insert' && !isQuickWrite;
  const hasImageCard = sourceImage !== null || (isImageEdit && !isImageRemoved);

  const renderThumbnail = () => {
	if (preparedImage && !isPreparingImage) {
	  return <Image source={{ uri: preparedImage.previewUri }} style={styles.thumbnailImage} resizeMode="contain" />;
	}
	if (isPreparingImage || isLoadingImage) {
	  return <ActivityIndicator color={colors.primary} />;
	}
	// A picture the app cannot show (EMF, SVG…) stays in the document.
	return <Text style={[styles.thumbnailPlaceholder, { color: colors.textMuted }]}>🖼</Text>;
  };

  const renderComposer = () => (
	<>
	  <TextInput
		ref={inputRef}
		style={[
		  styles.input,
		  { color: colors.text, backgroundColor: colors.inputBackground, borderColor: colors.border },
		]}
		value={composerText}
		onChangeText={setComposerText}
		placeholder={composerPlaceholder}
		placeholderTextColor={colors.placeholder}
		multiline
		editable={!isBusy}
	  />

	  <View style={styles.formatRow}>
		{showPositionButtons && renderPositionButtons()}
		<IconButton
		  icon="B"
		  accessibilityLabel="Negrito"
		  active={textStyle.bold === true}
		  onPress={() => setTextStyle((current) => ({ ...current, bold: !current.bold }))}
		/>
		{renderTextAlignmentButton()}
		<Pressable
		  accessibilityRole="button"
		  accessibilityLabel="Mais estilos: cor do texto e marca-texto"
		  accessibilityState={{ expanded: isStyleOpen }}
		  onPress={() => setIsStyleOpen((current) => !current)}
		  hitSlop={4}
		  style={({ pressed }) => [
			styles.styleToggle,
			{
			  backgroundColor: isStyleOpen ? colors.selection : colors.surfaceAlt,
			  borderColor: isStyleOpen || hasColorStyle ? colors.primary : colors.border,
			},
			pressed && styles.pressed,
		  ]}
		>
		  <Text style={styles.styleToggleIcon}>🎨</Text>
		  <Text
			style={[
			  styles.styleToggleSample,
			  { color: sampleColor, backgroundColor: highlightSwatch ?? 'transparent' },
			  textStyle.bold === true && styles.bold,
			]}
		  >
			Aa
		  </Text>
		  <Text style={[styles.styleToggleCaret, { color: colors.textSecondary }]}>{isStyleOpen ? '▴' : '▾'}</Text>
		</Pressable>
		{showPositionButtons ? (
		  // The before/after buttons take part of the row, so the attach button shows only its icon.
		  <IconButton
			icon="📎"
			accessibilityLabel={hasImageCard ? 'Trocar imagem' : 'Anexar imagem'}
			disabled={isBusy}
			onPress={() => setIsAttachMenuOpen(true)}
		  />
		) : (
		  <AppButton
			label={hasImageCard ? 'Trocar' : 'Anexar'}
			icon="📎"
			variant="neutral"
			compact
			disabled={isBusy}
			style={styles.attachButton}
			onPress={() => setIsAttachMenuOpen(true)}
		  />
		)}
	  </View>

	  {isStyleOpen && renderStylePicker()}

	  {hasImageCard ? (
		<View style={[styles.imageCard, { borderColor: colors.border, backgroundColor: colors.surfaceAlt }]}>
		  <View style={styles.imageMain}>
			<View style={[styles.thumbnail, { backgroundColor: colors.surface }]}>{renderThumbnail()}</View>
			<View style={styles.imageActions}>
			  <View style={styles.row}>
				<Text style={[styles.imageSizeLabel, { color: colors.textMuted }]} numberOfLines={1}>
				  Tamanho{' '}
				  <Text style={[styles.imageSizeValue, { color: colors.text }]}>{imageWidthPercent}%</Text>
				</Text>
				<IconButton
				  icon="↻"
				  accessibilityLabel="Girar 90 graus"
				  disabled={isBusy || isPreparingImage || sourceImage === null}
				  onPress={() => setRotation(rotateClockwise)}
				/>
				<IconButton icon="🗑" accessibilityLabel="Remover imagem" disabled={isBusy} onPress={handleRemoveImage} />
			  </View>
			  <Slider
				value={imageWidthPercent}
				min={MIN_IMAGE_WIDTH_PERCENT}
				max={MAX_IMAGE_WIDTH_PERCENT}
				accessibilityStep={5}
				disabled={isBusy}
				accessibilityLabel="Tamanho da imagem na página"
				accessibilityValueText={`${imageWidthPercent}% da largura da página`}
				onChange={setImageWidthPercent}
			  />
			  <SegmentedControl
				options={isTextBeside ? FLOATING_IMAGE_ALIGNMENT_OPTIONS : IMAGE_ALIGNMENT_OPTIONS}
				value={imageAlignment}
				disabled={isBusy}
				onChange={setImageAlignment}
			  />
			</View>
		  </View>
		  {composerText.trim() ? (
			<View style={styles.row}>
			  <Text style={[styles.placementLabel, { color: colors.textMuted }]}>Texto</Text>
			  <View style={styles.flex}>
				<SegmentedControl
				  options={TEXT_PLACEMENT_OPTIONS}
				  value={textPlacement}
				  disabled={isBusy}
				  onChange={handleTextPlacementChange}
				/>
			  </View>
			</View>
		  ) : null}
		</View>
	  ) : null}

	  <ActionMenu
		visible={isAttachMenuOpen}
		title="Anexar imagem"
		items={[
		  { key: 'camera', icon: '📷', label: 'Câmera', description: 'Tirar uma foto agora', onPress: () => handlePickImage('camera') },
		  { key: 'gallery', icon: '🖼', label: 'Galeria', description: 'Escolher uma foto do celular', onPress: () => handlePickImage('gallery') },
		]}
		onClose={() => setIsAttachMenuOpen(false)}
	  />
	</>
  );

  const renderDetailsState = () => {
	if (isLoadingDetails || !details) {
	  return (
		<View style={styles.row}>
		  <ActivityIndicator color={colors.primary} />
		  <Text style={{ color: colors.textSecondary }}>Lendo o bloco…</Text>
		</View>
	  );
	}
	if (restriction) {
	  return (
		<View style={[styles.notice, { backgroundColor: status.warning.background, borderColor: status.warning.border }]}>
		  <Text style={[styles.noticeText, { color: status.warning.text }]}>⚠️ {RESTRICTION_MESSAGES[restriction]}</Text>
		</View>
	  );
	}
	return null;
  };

  const renderEdit = () =>
	renderDetailsState() ?? (
	  <>
		{renderComposer()}
		<Text style={[styles.helper, { color: colors.textMuted }]}>
		  {isImageEdit
			? 'Apague o texto para deixar só a imagem, ou remova a imagem 🗑 para deixar só o texto.'
			: 'Imagens que o parágrafo já tem continuam no lugar.'}
		</Text>
	  </>
	);

  const renderDelete = () =>
	renderDetailsState() ?? (
	  <View style={[styles.notice, { backgroundColor: status.danger.background, borderColor: status.danger.border }]}>
		<Text style={[styles.noticeText, { color: status.danger.text }]}>
		  🗑 O bloco marcado em vermelho será removido. Você pode desfazer depois com ↶.
		</Text>
	  </View>
	);

  // compact: small button on the selected text line; otherwise a full button in the footer.
  const renderConfirm = (compact: boolean) => {
	const confirms: Record<DraftMode, { label: string; icon: string; variant: ButtonVariant; disabled: boolean; onPress: () => void }> = {
	  insert: { label: 'Inserir', icon: '➕', variant: 'primary', disabled: !canInsert, onPress: handleInsert },
	  edit: { label: 'Aplicar', icon: '✔', variant: 'success', disabled: !canEdit, onPress: handleEdit },
	  delete: { label: 'Excluir', icon: '🗑', variant: 'danger', disabled: !canDelete, onPress: onDelete },
	};
	return <AppButton {...confirms[mode]} compact={compact} style={compact ? undefined : styles.flex} />;
  };

  const renderHeader = (current: BlockSelection) => {
	if (isQuickWrite) {
	  const where = current.isBlank
		? 'Na linha em branco selecionada'
		: `${position === 'before' ? 'Antes de' : 'Depois de'} “${current.previewText || 'bloco sem texto'}”`;
	  return (
		<View style={styles.quickHeader}>
		  <View style={styles.flex}>
			<Text style={[styles.quickTitle, { color: colors.text }]}>✍️ Escrever aqui</Text>
			<Text style={[styles.selection, { color: colors.textSecondary }]} numberOfLines={1}>
			  {where}
			</Text>
		  </View>
		  <AppButton
			label="Mais ações"
			icon="⋯"
			variant="ghost"
			compact
			disabled={isBusy}
			onPress={() => setShowAllActions(true)}
		  />
		</View>
	  );
	}
	return (
	  <>
		<View style={styles.row}>
		  <Text style={[styles.selection, styles.flex, { color: colors.textSecondary }]} numberOfLines={1}>
			📍 “{current.previewText || '(bloco vazio)'}”
		  </Text>
		  <IconButton icon="✕" accessibilityLabel="Cancelar" compact disabled={isBusy} onPress={onCancel} />
		  {renderConfirm(true)}
		</View>

		<SegmentedControl
		  options={[
			{ value: 'insert', label: '➕ Inserir' },
			{ value: 'edit', label: '✏️ Editar' },
			{ value: 'delete', label: '🗑 Excluir' },
		  ]}
		  value={mode}
		  disabled={isBusy}
		  onChange={setMode}
		/>
	  </>
	);
  };

  return (
	<View style={[styles.panel, { backgroundColor: colors.surface, borderTopColor: colors.border }]}>
	  <View
		accessible
		accessibilityRole="adjustable"
		accessibilityLabel="Altura da caixa"
		accessibilityHint="Arraste para cima para aumentar ou para baixo para diminuir"
		accessibilityValue={{ text: `${Math.round(panelHeight)} pontos` }}
		accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
		onAccessibilityAction={handleResizeAccessibilityAction}
		hitSlop={{ top: 8, bottom: 4 }}
		style={styles.handleArea}
		{...resizeResponder.panHandlers}
	  >
		<View
		  style={[styles.handleBar, { backgroundColor: dragHeight !== null ? colors.primary : colors.textMuted }]}
		/>
	  </View>
	  <ScrollView
		style={{ maxHeight: panelHeight }}
		contentContainerStyle={[styles.content, styles.contentBelowHandle]}
		onLayout={(event) => {
		  resizeRef.current.renderedHeight = event.nativeEvent.layout.height;
		}}
		keyboardShouldPersistTaps="handled"
	  >
		{renderHeader(selection)}

		{mode === 'insert' ? renderComposer() : mode === 'edit' ? renderEdit() : renderDelete()}
	  </ScrollView>

	  {isQuickWrite && (
		<View style={[styles.row, styles.footer]}>
		  <AppButton label="Cancelar" variant="neutral" disabled={isBusy} style={styles.flex} onPress={onCancel} />
		  {renderConfirm(false)}
		</View>
	  )}
	</View>
  );
}

const styles = StyleSheet.create({
  panel: {
	borderTopWidth: StyleSheet.hairlineWidth,
  },
  hintPanel: {
	padding: SPACING.md,
  },
  handleArea: {
	alignItems: 'center',
	justifyContent: 'center',
	height: 20,
  },
  handleBar: {
	width: 44,
	height: 5,
	borderRadius: RADIUS.pill,
	opacity: 0.7,
  },
  content: {
	padding: SPACING.md,
	gap: SPACING.sm + 2,
  },
  contentBelowHandle: {
	paddingTop: SPACING.xs,
  },
  footer: {
	paddingHorizontal: SPACING.md,
	paddingBottom: SPACING.md,
	paddingTop: SPACING.xs,
  },
  hint: {
	textAlign: 'center',
	fontSize: 14,
  },
  selection: {
	fontStyle: 'italic',
  },
  row: {
	flexDirection: 'row',
	alignItems: 'center',
	gap: SPACING.sm,
  },
  flex: {
	flex: 1,
  },
  input: {
	minHeight: 52,
	maxHeight: 140,
	borderWidth: 1,
	borderRadius: RADIUS.md,
	padding: SPACING.sm + 2,
	fontSize: 15,
	textAlignVertical: 'top',
  },
  helper: {
	fontSize: 12,
  },
  formatRow: {
	flexDirection: 'row',
	alignItems: 'center',
	flexWrap: 'wrap',
	gap: SPACING.sm,
  },
  formatLabel: {
	fontSize: 12,
	fontWeight: '700',
  },
  quickHeader: {
	flexDirection: 'row',
	alignItems: 'center',
	gap: SPACING.sm,
  },
  quickTitle: {
	fontSize: 16,
	fontWeight: '800',
  },
  styleToggle: {
	height: 40,
	flexDirection: 'row',
	alignItems: 'center',
	gap: SPACING.xs + 2,
	paddingHorizontal: SPACING.sm + 2,
	borderRadius: RADIUS.md,
	borderWidth: 1,
  },
  styleToggleIcon: {
	fontSize: 16,
  },
  styleToggleSample: {
	fontSize: 16,
	fontWeight: '600',
	paddingHorizontal: 3,
	borderRadius: 3,
  },
  styleToggleCaret: {
	fontSize: 12,
  },
  bold: {
	fontWeight: '900',
  },
  pressed: {
	opacity: 0.7,
  },
  styleCard: {
	gap: SPACING.sm,
	padding: SPACING.sm + 2,
	borderWidth: 1,
	borderRadius: RADIUS.md,
  },
  swatch: {
	width: 30,
	height: 30,
	borderRadius: RADIUS.pill,
	borderWidth: 2,
	alignItems: 'center',
	justifyContent: 'center',
  },
  swatchSelected: {
	borderWidth: 3,
	transform: [{ scale: 1.1 }],
  },
  swatchLabel: {
	fontSize: 13,
	fontWeight: '800',
  },
  imageCard: {
	gap: SPACING.sm,
	padding: SPACING.sm,
	borderWidth: 1,
	borderRadius: RADIUS.md,
  },
  imageMain: {
	flexDirection: 'row',
	alignItems: 'center',
	gap: SPACING.sm,
  },
  thumbnail: {
	width: 84,
	height: 84,
	borderRadius: RADIUS.sm,
	alignItems: 'center',
	justifyContent: 'center',
	overflow: 'hidden',
  },
  thumbnailImage: {
	width: '100%',
	height: '100%',
  },
  thumbnailPlaceholder: {
	fontSize: 32,
  },
  positionGroup: {
	flexDirection: 'row',
	height: 40,
	borderWidth: 1,
	borderRadius: RADIUS.md,
	overflow: 'hidden',
  },
  positionButton: {
	width: 34,
	alignItems: 'center',
	justifyContent: 'center',
  },
  positionIcon: {
	fontSize: 16,
	fontWeight: '700',
  },
  imageActions: {
	flex: 1,
	gap: SPACING.xs,
  },
  imageSizeLabel: {
	flex: 1,
	fontSize: 12,
	fontWeight: '700',
  },
  imageSizeValue: {
	fontSize: 15,
	fontWeight: '800',
  },
  placementLabel: {
	fontSize: 12,
	fontWeight: '700',
  },
  alignButton: {
	width: 40,
	height: 40,
	gap: 3,
	justifyContent: 'center',
	paddingHorizontal: 10,
	borderRadius: RADIUS.md,
	borderWidth: 1,
  },
  alignBar: {
	height: 2,
	borderRadius: 1,
  },
  attachButton: {
	flex: 1,
	minHeight: 40,
  },
  notice: {
	padding: SPACING.md,
	borderWidth: 1,
	borderRadius: RADIUS.md,
  },
  noticeText: {
	fontSize: 14,
	fontWeight: '600',
  },
});
