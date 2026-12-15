import type { ReactNode } from 'react';
import { useRef } from 'react';
import { Animated, PanResponder, Pressable, StyleSheet, Text } from 'react-native';
import type { AccessibilityActionEvent, LayoutChangeEvent, StyleProp, ViewStyle } from 'react-native';

import { shouldDismissSwipe } from './swipeToDismiss';
import { useTheme } from './themeContext';

const MIN_EXIT_DISTANCE = 400;
const EXIT_DURATION_MS = 180;

interface DismissibleProps {
  children: ReactNode;
  /** Called after the exit animation. The parent should stop rendering the component. */
  onDismiss: () => void;
  /** Read by the screen reader on the close button. */
  closeLabel?: string;
  closeColor?: string;
  /** Style of the row that holds the content and the close button. */
  style?: StyleProp<ViewStyle>;
}

/**
 * Row with a ✕ button that can also be swiped to the right to close it.
 */
export function Dismissible({ children, onDismiss, closeLabel = 'Fechar aviso', closeColor, style }: DismissibleProps) {
  const { theme } = useTheme();
  const translateX = useRef(new Animated.Value(0)).current;
  const widthRef = useRef(0);
  const isClosingRef = useRef(false);
  const onDismissRef = useRef(onDismiss);
  onDismissRef.current = onDismiss;

  const close = () => {
	if (isClosingRef.current) {
	  return;
	}
	isClosingRef.current = true;
	Animated.timing(translateX, {
	  toValue: Math.max(widthRef.current, MIN_EXIT_DISTANCE),
	  duration: EXIT_DURATION_MS,
	  useNativeDriver: true,
	}).start(() => onDismissRef.current());
  };
  const closeRef = useRef(close);
  closeRef.current = close;

  const springBack = () => Animated.spring(translateX, { toValue: 0, useNativeDriver: true }).start();

  const panResponder = useRef(
	PanResponder.create({
	  // Only a clear horizontal drag to the right; taps and vertical scrolls keep working.
	  onMoveShouldSetPanResponder: (_event, gesture) => gesture.dx > 8 && Math.abs(gesture.dx) > Math.abs(gesture.dy) * 1.5,
	  onPanResponderMove: (_event, gesture) => translateX.setValue(Math.max(0, gesture.dx)),
	  onPanResponderRelease: (_event, gesture) => {
		if (shouldDismissSwipe(gesture.dx, gesture.vx, widthRef.current)) {
		  closeRef.current();
		} else {
		  springBack();
		}
	  },
	  onPanResponderTerminate: springBack,
	}),
  ).current;

  const handleLayout = (event: LayoutChangeEvent) => {
	widthRef.current = event.nativeEvent.layout.width;
  };

  const handleAccessibilityAction = (event: AccessibilityActionEvent) => {
	if (event.nativeEvent.actionName === 'dismiss') {
	  close();
	}
  };

  const opacity = translateX.interpolate({ inputRange: [0, 300], outputRange: [1, 0.2], extrapolate: 'clamp' });

  return (
	<Animated.View
	  onLayout={handleLayout}
	  accessibilityActions={[{ name: 'dismiss', label: closeLabel }]}
	  onAccessibilityAction={handleAccessibilityAction}
	  style={[styles.row, style, { opacity, transform: [{ translateX }] }]}
	  {...panResponder.panHandlers}
	>
	  {children}
	  <Pressable
		accessibilityRole="button"
		accessibilityLabel={closeLabel}
		hitSlop={10}
		onPress={close}
		style={({ pressed }) => [styles.close, pressed && styles.pressed]}
	  >
		<Text style={[styles.closeIcon, { color: closeColor ?? theme.colors.textMuted }]}>✕</Text>
	  </Pressable>
	</Animated.View>
  );
}

const styles = StyleSheet.create({
  row: {
	flexDirection: 'row',
	alignItems: 'center',
  },
  close: {
	width: 28,
	height: 28,
	marginLeft: 4,
	borderRadius: 14,
	alignItems: 'center',
	justifyContent: 'center',
  },
  pressed: {
	opacity: 0.5,
  },
  closeIcon: {
	fontSize: 15,
	fontWeight: '700',
  },
});
