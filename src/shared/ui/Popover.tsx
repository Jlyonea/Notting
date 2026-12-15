import type { ReactNode } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import { Modal, Pressable, StyleSheet, View } from 'react-native';

import { RADIUS, SPACING } from './theme';
import { useTheme } from './themeContext';

interface PopoverProps {
  visible: boolean;
  /** Window position of the popover top, usually the bottom of the bar that opened it. */
  top: number;
  /** Screen side the popover sticks to. */
  side: 'left' | 'right';
  onClose: () => void;
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
}

/**
 * Floating card under the header. A tap outside it (or the back button) closes it.
 */
export function Popover({ visible, top, side, onClose, style, children }: PopoverProps) {
  const { theme } = useTheme();
  return (
	<Modal visible={visible} transparent animationType="fade" statusBarTranslucent onRequestClose={onClose}>
	  <Pressable style={StyleSheet.absoluteFill} accessibilityLabel="Fechar" onPress={onClose} />
	  <View
		style={[
		  styles.card,
		  side === 'left' ? styles.left : styles.right,
		  { top, backgroundColor: theme.colors.surface, borderColor: theme.colors.border },
		  style,
		]}
	  >
		{children}
	  </View>
	</Modal>
  );
}

const styles = StyleSheet.create({
  card: {
	position: 'absolute',
	maxWidth: 320,
	borderWidth: StyleSheet.hairlineWidth,
	borderRadius: RADIUS.md,
	elevation: 8,
	shadowColor: '#000000',
	shadowOpacity: 0.2,
	shadowRadius: 8,
	shadowOffset: { width: 0, height: 4 },
  },
  left: {
	left: SPACING.sm,
  },
  right: {
	right: SPACING.sm,
  },
});
