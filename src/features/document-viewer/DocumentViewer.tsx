import type { Ref } from 'react';
import { useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import type { LayoutChangeEvent } from 'react-native';
import { captureRef } from 'react-native-view-shot';
import { WebView } from 'react-native-webview';
import type { WebViewMessageEvent } from 'react-native-webview';

import type { InsertPosition, TextPlacement } from '../../shared/docx/insertContent';
import type { ParagraphAlignment, TextStyle } from '../../shared/docx/textParagraph';
import { RADIUS, SPACING } from '../../shared/ui/theme';
import { useTheme } from '../../shared/ui/themeContext';
import { buildViewerHtml } from './viewerHtml';
import { clampZoom, stepZoom, ZOOM_STEP } from './zoom';
import { ZoomControls } from './ZoomControls';

export interface BlockSelection {
  blockIndex: number;
  previewText: string;
  /** The tapped block is an empty line: what the user writes takes its place. */
  isBlank?: boolean;
  /** Set when the user tapped the empty page area before or after this block. */
  position?: InsertPosition | null;
  /** The user tapped a picture: the panel opens on editing the image and its text. */
  isImage?: boolean;
}

export type DraftMode = 'insert' | 'edit' | 'delete';

/**
 * Content shown in the preview at the chosen point before the user confirms the change.
 */
export interface ViewerDraft {
  blockIndex: number;
  mode: DraftMode;
  position: InsertPosition;
  text: string;
  style?: TextStyle;
  imageUri?: string | null;
  imageWidthRatio?: number;
  imageAlignment?: ParagraphAlignment;
  /** Alignment of the text. The look of the document decides when omitted. */
  textAlignment?: ParagraphAlignment | null;
  textPlacement?: TextPlacement;
  /** Shows the draft in place of the selected empty line. */
  replaceBlank?: boolean;
  /** In edit mode, a block replaced together with the selected one (the text attached to an image). */
  linkedBlockIndex?: number | null;
}

export interface SearchResult {
  total: number;
  current: number;
}

export interface ExportedPages {
  html: string;
  widthPt: number;
  heightPt: number;
}

export interface DocumentViewerHandle {
  searchStep: (delta: number) => void;
  exportHtml: () => Promise<ExportedPages>;
  /** Captures the top of the first page and returns it as a base64 JPEG. */
  captureThumbnail: () => Promise<string>;
}

interface DocumentViewerProps {
  ref?: Ref<DocumentViewerHandle>;
  previewBase64: string;
  focusBlockIndex: number | null;
  hasSelection: boolean;
  draft: ViewerDraft | null;
  /** Null when the search bar is closed. */
  searchQuery: string | null;
  onSearchResult: (result: SearchResult) => void;
  onBlockSelected: (selection: BlockSelection) => void;
  onRendered?: () => void;
  onError: (message: string) => void;
}

type ViewerMessage =
  | { type: 'ready' }
  | { type: 'rendered' }
  | ({ type: 'blockSelected' } & BlockSelection)
  | { type: 'searchResult'; total: number; current: number }
  | ({ type: 'exportHtml' } & ExportedPages)
  | { type: 'captureReady' }
  | { type: 'zoomChanged'; zoom: number }
  | { type: 'error'; message: string };

interface PendingRequest<T> {
  resolve: (value: T) => void;
  reject: (error: Error) => void;
}

const SEARCH_DELAY_MS = 250;
const REQUEST_TIMEOUT_MS = 20000;
const THUMBNAIL_WIDTH = 240;

export function DocumentViewer({
  ref,
  previewBase64,
  focusBlockIndex,
  hasSelection,
  draft,
  searchQuery,
  onSearchResult,
  onBlockSelected,
  onRendered,
  onError,
}: DocumentViewerProps) {
  const { theme } = useTheme();
  const webViewRef = useRef<WebView>(null);
  const captureViewRef = useRef<View>(null);
  const layoutRef = useRef({ width: 0, height: 0 });
  const exportRequestRef = useRef<PendingRequest<ExportedPages> | null>(null);
  const captureRequestRef = useRef<PendingRequest<void> | null>(null);
  const html = useMemo(buildViewerHtml, []);
  const [isReady, setIsReady] = useState(false);
  const [isRendering, setIsRendering] = useState(true);
  const [renderCount, setRenderCount] = useState(0);
  const [zoom, setZoom] = useState(1);

  const inject = (script: string) => webViewRef.current?.injectJavaScript(`${script}; true;`);

  useEffect(() => {
	if (!isReady) {
	  return;
	}
	setIsRendering(true);
	const focus = focusBlockIndex === null ? 'null' : String(focusBlockIndex);
	inject(`window.nottingRender(${JSON.stringify(previewBase64)}, ${focus})`);
  }, [isReady, previewBase64, focusBlockIndex]);

  useEffect(() => {
	if (isReady && !hasSelection) {
	  inject('window.nottingClearSelection()');
	}
  }, [isReady, hasSelection]);

  // Sent again after every render, because rendering replaces the page content.
  useEffect(() => {
	if (isReady) {
	  inject(`window.nottingShowDraft(${JSON.stringify(draft)})`);
	}
  }, [isReady, draft, renderCount]);

  useEffect(() => {
	if (isReady) {
	  inject(`window.nottingSetBackground(${JSON.stringify(theme.colors.viewerBackground)})`);
	}
  }, [isReady, theme.colors.viewerBackground]);

  useEffect(() => {
	if (!isReady) {
	  return undefined;
	}
	if (searchQuery === null) {
	  inject('window.nottingSearchClear()');
	  return undefined;
	}
	const timer = setTimeout(() => inject(`window.nottingSearch(${JSON.stringify(searchQuery)})`), SEARCH_DELAY_MS);
	return () => clearTimeout(timer);
  }, [isReady, searchQuery]);

  const request = <T,>(pendingRef: { current: PendingRequest<T> | null }, script: string): Promise<T> =>
	new Promise<T>((resolve, reject) => {
	  if (!isReady) {
		reject(new Error('The document preview is not ready yet.'));
		return;
	  }
	  pendingRef.current?.reject(new Error('A newer request replaced this one.'));
	  const timer = setTimeout(() => {
		pendingRef.current = null;
		reject(new Error('The document preview did not respond in time.'));
	  }, REQUEST_TIMEOUT_MS);
	  pendingRef.current = {
		resolve: (value) => {
		  clearTimeout(timer);
		  pendingRef.current = null;
		  resolve(value);
		},
		reject: (error) => {
		  clearTimeout(timer);
		  pendingRef.current = null;
		  reject(error);
		},
	  };
	  inject(script);
	});

  useImperativeHandle(ref, () => ({
	searchStep: (delta) => inject(`window.nottingSearchStep(${delta})`),
	exportHtml: () => request(exportRequestRef, 'window.nottingExportHtml()'),
	captureThumbnail: async () => {
	  await request(captureRequestRef, 'window.nottingPrepareCapture()');
	  try {
		const { width, height } = layoutRef.current;
		if (width <= 0 || height <= 0) {
		  throw new Error('The document preview has no size yet.');
		}
		// base64 instead of a temporary file: the file would go to a cache folder the app may not read (Expo Go).
		return await captureRef(captureViewRef, {
		  format: 'jpg',
		  quality: 0.7,
		  result: 'base64',
		  width: THUMBNAIL_WIDTH,
		  height: Math.round((THUMBNAIL_WIDTH * height) / width),
		});
	  } finally {
		inject('window.nottingFinishCapture()');
	  }
	},
  }));

  const handleMessage = (event: WebViewMessageEvent) => {
	let message: ViewerMessage;
	try {
	  message = JSON.parse(event.nativeEvent.data) as ViewerMessage;
	} catch {
	  return;
	}

	switch (message.type) {
	  case 'ready':
		setIsReady(true);
		break;
	  case 'rendered':
		setIsRendering(false);
		setRenderCount((count) => count + 1);
		onRendered?.();
		break;
	  case 'blockSelected':
		onBlockSelected({
		  blockIndex: message.blockIndex,
		  previewText: message.previewText,
		  isBlank: message.isBlank === true,
		  position: message.position ?? null,
		  isImage: message.isImage === true,
		});
		break;
	  case 'searchResult':
		onSearchResult({ total: message.total, current: message.current });
		break;
	  case 'exportHtml':
		exportRequestRef.current?.resolve({ html: message.html, widthPt: message.widthPt, heightPt: message.heightPt });
		break;
	  case 'captureReady':
		captureRequestRef.current?.resolve();
		break;
	  case 'zoomChanged':
		setZoom(clampZoom(message.zoom));
		break;
	  case 'error':
		setIsRendering(false);
		onError(message.message);
		break;
	}
  };

  const handleLayout = (event: LayoutChangeEvent) => {
	const { width, height } = event.nativeEvent.layout;
	layoutRef.current = { width, height };
  };

  return (
	<View style={styles.container}>
	  <View ref={captureViewRef} collapsable={false} style={styles.container} onLayout={handleLayout}>
		<WebView
		  ref={webViewRef}
		  originWhitelist={['*']}
		  source={{ html }}
		  onMessage={handleMessage}
		  javaScriptEnabled
		  setSupportMultipleWindows={false}
		  // The page handles the pinch itself, so the zoom also works with the buttons and keeps the page width in view.
		  setBuiltInZoomControls={false}
		  style={[styles.webView, { backgroundColor: theme.colors.viewerBackground }]}
		/>
	  </View>
	  <ZoomControls
		zoom={zoom}
		disabled={!isReady || isRendering}
		onZoomOut={() => inject(`window.nottingZoomTo(${stepZoom(zoom, 1 / ZOOM_STEP)})`)}
		onZoomIn={() => inject(`window.nottingZoomTo(${stepZoom(zoom, ZOOM_STEP)})`)}
		onReset={() => inject('window.nottingZoomReset()')}
	  />
	  {isRendering && (
		<View style={[styles.loadingOverlay, { backgroundColor: theme.colors.backdrop }]} pointerEvents="none">
		  <View style={[styles.loadingCard, { backgroundColor: theme.colors.surface }]}>
			<ActivityIndicator size="small" color={theme.colors.primary} />
			<Text style={[styles.loadingText, { color: theme.colors.text }]}>Gerando pré-visualização…</Text>
		  </View>
		</View>
	  )}
	</View>
  );
}

const styles = StyleSheet.create({
  container: {
	flex: 1,
  },
  webView: {
	flex: 1,
  },
  loadingOverlay: {
	...StyleSheet.absoluteFillObject,
	alignItems: 'center',
	justifyContent: 'center',
  },
  loadingCard: {
	flexDirection: 'row',
	alignItems: 'center',
	gap: SPACING.sm,
	paddingHorizontal: SPACING.lg,
	paddingVertical: SPACING.md,
	borderRadius: RADIUS.lg,
  },
  loadingText: {
	fontSize: 14,
	fontWeight: '600',
  },
});
