import { Pressable, StyleSheet, Text, View } from 'react-native';

import { RADIUS, SPACING } from './theme';
import { useTheme } from './themeContext';

export interface SegmentOption<T extends string> {
  value: T;
  label: string;
}

interface SegmentedControlProps<T extends string> {
  options: SegmentOption<T>[];
  value: T;
  disabled?: boolean;
  onChange: (value: T) => void;
}

export function SegmentedControl<T extends string>({ options, value, disabled = false, onChange }: SegmentedControlProps<T>) {
  const { theme } = useTheme();
  return (
	<View style={[styles.container, { backgroundColor: theme.colors.surfaceAlt, borderColor: theme.colors.border }]}>
	  {options.map((option) => {
		const isSelected = option.value === value;
		return (
		  <Pressable
			key={option.value}
			accessibilityRole="button"
			accessibilityState={{ selected: isSelected, disabled }}
			disabled={disabled}
			onPress={() => onChange(option.value)}
			style={({ pressed }) => [
			  styles.segment,
			  isSelected && { backgroundColor: theme.colors.primary },
			  pressed && styles.pressed,
			]}
		  >
			<Text
			  style={[styles.label, { color: isSelected ? theme.colors.onPrimary : theme.colors.textSecondary }]}
			  numberOfLines={1}
			>
			  {option.label}
			</Text>
		  </Pressable>
		);
	  })}
	</View>
  );
}

const styles = StyleSheet.create({
  container: {
	flexDirection: 'row',
	padding: 3,
	gap: 3,
	borderRadius: RADIUS.md,
	borderWidth: 1,
  },
  segment: {
	flex: 1,
	minHeight: 36,
	paddingHorizontal: SPACING.sm,
	borderRadius: RADIUS.sm + 2,
	alignItems: 'center',
	justifyContent: 'center',
  },
  pressed: {
	opacity: 0.75,
  },
  label: {
	fontSize: 13,
	fontWeight: '700',
  },
});
