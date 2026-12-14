import type { StyleProp, ViewStyle } from 'react-native';
import { Pressable, StyleSheet, Text } from 'react-native';

import type { Theme } from './theme';
import { RADIUS, SPACING } from './theme';
import { useTheme } from './themeContext';

export type ButtonVariant = 'primary' | 'success' | 'danger' | 'neutral' | 'ghost';

interface AppButtonProps {
  label: string;
  icon?: string;
  variant?: ButtonVariant;
  disabled?: boolean;
  compact?: boolean;
  style?: StyleProp<ViewStyle>;
  onPress: () => void;
}

interface VariantColors {
  background: string;
  text: string;
  border: string;
}

function getVariantColors(theme: Theme, variant: ButtonVariant): VariantColors {
  const { colors } = theme;
  switch (variant) {
	case 'primary':
	  return { background: colors.primary, text: colors.onPrimary, border: colors.primary };
	case 'success':
	  return { background: colors.success, text: colors.onSolid, border: colors.success };
	case 'danger':
	  return { background: colors.danger, text: colors.onSolid, border: colors.danger };
	case 'neutral':
	  return { background: colors.surfaceAlt, text: colors.text, border: colors.border };
	case 'ghost':
	  return { background: 'transparent', text: colors.primary, border: 'transparent' };
  }
}

export function AppButton({
  label,
  icon,
  variant = 'primary',
  disabled = false,
  compact = false,
  style,
  onPress,
}: AppButtonProps) {
  const { theme } = useTheme();
  const colors = getVariantColors(theme, variant);
  return (
	<Pressable
	  accessibilityRole="button"
	  accessibilityLabel={label}
	  accessibilityState={{ disabled }}
	  disabled={disabled}
	  onPress={onPress}
	  style={({ pressed }) => [
		styles.button,
		compact && styles.compact,
		{ backgroundColor: colors.background, borderColor: colors.border },
		pressed && styles.pressed,
		disabled && styles.disabled,
		style,
	  ]}
	>
	  <Text style={[styles.label, compact && styles.compactLabel, { color: colors.text }]} numberOfLines={1}>
		{icon ? `${icon}  ${label}` : label}
	  </Text>
	</Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
	minHeight: 44,
	paddingHorizontal: SPACING.lg,
	paddingVertical: SPACING.sm,
	borderRadius: RADIUS.md,
	borderWidth: 1,
	alignItems: 'center',
	justifyContent: 'center',
  },
  compact: {
	minHeight: 36,
	paddingHorizontal: SPACING.md,
	paddingVertical: SPACING.xs,
  },
  pressed: {
	opacity: 0.75,
	transform: [{ scale: 0.98 }],
  },
  disabled: {
	opacity: 0.4,
  },
  label: {
	fontSize: 15,
	fontWeight: '700',
  },
  compactLabel: {
	fontSize: 13,
  },
});
