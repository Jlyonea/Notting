import { Pressable, StyleSheet, Text } from 'react-native';

import { RADIUS } from './theme';
import { useTheme } from './themeContext';

interface IconButtonProps {
  icon: string;
  accessibilityLabel: string;
  disabled?: boolean;
  active?: boolean;
  onPress: () => void;
}

export function IconButton({ icon, accessibilityLabel, disabled = false, active = false, onPress }: IconButtonProps) {
  const { theme } = useTheme();
  return (
	<Pressable
	  accessibilityRole="button"
	  accessibilityLabel={accessibilityLabel}
	  accessibilityState={{ disabled, selected: active }}
	  disabled={disabled}
	  onPress={onPress}
	  hitSlop={4}
	  style={({ pressed }) => [
		styles.button,
		{
		  backgroundColor: active ? theme.colors.selection : theme.colors.surfaceAlt,
		  borderColor: active ? theme.colors.primary : theme.colors.border,
		},
		pressed && styles.pressed,
		disabled && styles.disabled,
	  ]}
	>
	  <Text style={[styles.icon, { color: theme.colors.text }]}>{icon}</Text>
	</Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
	width: 40,
	height: 40,
	borderRadius: RADIUS.md,
	borderWidth: 1,
	alignItems: 'center',
	justifyContent: 'center',
  },
  pressed: {
	opacity: 0.7,
	transform: [{ scale: 0.95 }],
  },
  disabled: {
	opacity: 0.35,
  },
  icon: {
	fontSize: 18,
  },
});
