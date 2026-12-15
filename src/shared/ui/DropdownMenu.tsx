import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { ActionMenuItem } from './ActionMenu';
import { Popover } from './Popover';
import { RADIUS, SPACING } from './theme';
import { useTheme } from './themeContext';

interface DropdownMenuProps {
  visible: boolean;
  /** Window position of the menu top (the bottom of the header). */
  top: number;
  items: ActionMenuItem[];
  onClose: () => void;
}

/**
 * Menu that drops down from the right of the header. It closes before the chosen action runs.
 */
export function DropdownMenu({ visible, top, items, onClose }: DropdownMenuProps) {
  const { theme } = useTheme();
  return (
	<Popover visible={visible} top={top} side="right" onClose={onClose} style={styles.menu}>
	  {items.map((item, index) => {
		const color = item.tone === 'danger' ? theme.status.danger.text : theme.colors.text;
		const startsDangerGroup = item.tone === 'danger' && index > 0 && items[index - 1].tone !== 'danger';
		return (
		  <View key={item.key}>
			{startsDangerGroup && <View style={[styles.divider, { backgroundColor: theme.colors.border }]} />}
			<Pressable
			  accessibilityRole="menuitem"
			  accessibilityState={{ disabled: item.disabled }}
			  disabled={item.disabled}
			  onPress={() => {
				onClose();
				item.onPress();
			  }}
			  style={({ pressed }) => [
				styles.item,
				pressed && { backgroundColor: theme.colors.surfaceAlt },
				item.disabled && styles.disabled,
			  ]}
			>
			  <Text style={styles.icon}>{item.icon}</Text>
			  <View style={styles.texts}>
				<Text style={[styles.label, { color }]} numberOfLines={1}>
				  {item.label}
				</Text>
				{item.description ? (
				  <Text style={[styles.description, { color: theme.colors.textMuted }]} numberOfLines={1}>
					{item.description}
				  </Text>
				) : null}
			  </View>
			</Pressable>
		  </View>
		);
	  })}
	</Popover>
  );
}

const styles = StyleSheet.create({
  menu: {
	width: 260,
	paddingVertical: SPACING.xs,
  },
  item: {
	flexDirection: 'row',
	alignItems: 'center',
	gap: SPACING.sm + 2,
	paddingHorizontal: SPACING.md,
	paddingVertical: SPACING.sm + 2,
	borderRadius: RADIUS.sm,
	marginHorizontal: SPACING.xs,
  },
  disabled: {
	opacity: 0.4,
  },
  icon: {
	fontSize: 18,
	width: 24,
	textAlign: 'center',
  },
  texts: {
	flex: 1,
	gap: 1,
  },
  label: {
	fontSize: 15,
	fontWeight: '600',
  },
  description: {
	fontSize: 11,
  },
  divider: {
	height: StyleSheet.hairlineWidth,
	marginVertical: SPACING.xs,
	marginHorizontal: SPACING.md,
  },
});
