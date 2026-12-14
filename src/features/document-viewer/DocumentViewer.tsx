import { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { WebView } from 'react-native-webview';
import type { WebViewMessageEvent } from 'react-native-webview';

import { buildViewerHtml } from './viewerHtml';

export interface BlockSelection {
  blockIndex: number;
  previewText: string;
}

interface DocumentViewerProps {
  previewBase64: string;
  focusBlockIndex: number | null;
  hasSelection: boolean;
  onBlockSelected: (selection: BlockSelection) => void;
  onError: (message: string) => void;
}

type ViewerMessage =
  | { type: 'ready' }
  | { type: 'rendered' }
  | { type: 'blockSelected'; blockIndex: number; previewText: string }
  | { type: 'error'; message: string };

export function DocumentViewer({
  previewBase64,
  focusBlockIndex,
  hasSelection,
  onBlockSelected,
  onError,
}: DocumentViewerProps) {
  const webViewRef = useRef<WebView>(null);
  const html = useMemo(buildViewerHtml, []);
  const [isReady, setIsReady] = useState(false);
  const [isRendering, setIsRendering] = useState(true);

  useEffect(() => {
	if (!isReady) {
	  return;
	}
	setIsRendering(true);
	const focus = focusBlockIndex === null ? 'null' : String(focusBlockIndex);
	webViewRef.current?.injectJavaScript(`window.nottingRender(${JSON.stringify(previewBase64)}, ${focus}); true;`);
  }, [isReady, previewBase64, focusBlockIndex]);

  useEffect(() => {
    if (isReady && !hasSelection) {
      webViewRef.current?.injectJavaScript('window.nottingClearSelection(); true;');
    }
  }, [isReady, hasSelection]);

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
		break;
	  case 'blockSelected':
		onBlockSelected({ blockIndex: message.blockIndex, previewText: message.previewText });
		break;
	  case 'error':
		setIsRendering(false);
		onError(message.message);
		break;
	}
  };

  return (
	<View style={styles.container}>
	  <WebView
		ref={webViewRef}
		originWhitelist={['*']}
		source={{ html }}
		onMessage={handleMessage}
		javaScriptEnabled
		setSupportMultipleWindows={false}
		style={styles.webView}
	  />
	  {isRendering && (
		<View style={styles.loadingOverlay} pointerEvents="none">
		  <ActivityIndicator size="large" color="#1e88e5" />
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
	backgroundColor: '#e9ecef',
  },
  loadingOverlay: {
	...StyleSheet.absoluteFillObject,
	alignItems: 'center',
	justifyContent: 'center',
	backgroundColor: 'rgba(233, 236, 239, 0.6)',
  },
});
