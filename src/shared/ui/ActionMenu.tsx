import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';

import { RADIUS, SPACING } from './theme';
import { useTheme } from './themeContext';

export interface ActionMenuItem {
  key: string;
  icon: string;
  label: string;
  description?: string;
  tone?: 'default' | 'danger';
  disabled?: boolean;
  onPress: () => void;
}

interface ActionMenuProps {
  visible: boolean;
  title: string;
  items: ActionMenuItem[];
  onClose: () => void;
}

/**
 * Bottom sheet with a list of actions. The menu closes before the chosen action runs.
 */
export function ActionMenu({ visible, title, items, onClose }: ActionMenuProps) {
  const { theme } = useTheme();
  return (
	<Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
	  <Pressable style={[styles.backdrop, { backgroundColor: theme.colors.backdrop }]} onPress={onClose}>
		<Pressable style={[styles.sheet, { backgroundColor: theme.colors.surface }]} onPress={() => undefined}>
		  <View style={[styles.handle, { backgroundColor: theme.colors.border }]} />
		  <Text style={[styles.title, { color: theme.colors.textMuted }]}>{title}</Text>
		  {items.map((item) => {
			const color = item.tone === 'danger' ? theme.status.danger.text : theme.colors.text;
			return (
			  <Pressable
				key={item.key}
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
				  <Text style={[styles.label, { color }]}>{item.label}</Text>
				  {item.description ? (
					<Text style={[styles.description, { color: theme.colors.textMuted }]}>{item.description}</Text>
				  ) : null}
				</View>
			  </Pressable>
			);
		  })}
		</Pressable>
	  </Pressable>
	</Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
	flex: 1,
	justifyContent: 'flex-end',
  },
  sheet: {
	paddingHorizontal: SPACING.sm,
	paddingTop: SPACING.sm,
	paddingBottom: SPACING.xl + SPACING.md,
	borderTopLeftRadius: RADIUS.lg + 4,
	borderTopRightRadius: RADIUS.lg + 4,
  },
  handle: {
	alignSelf: 'center',
	width: 40,
	height: 4,
	borderRadius: RADIUS.pill,
	marginBottom: SPACING.sm,
  },
  title: {
	paddingHorizontal: SPACING.md,
	paddingBottom: SPACING.sm,
	fontSize: 12,
	fontWeight: '700',
	textTransform: 'uppercase',
	letterSpacing: 0.5,
  },
  item: {
	flexDirection: 'row',
	alignItems: 'center',
	gap: SPACING.md,
	paddingHorizontal: SPACING.md,
	paddingVertical: SPACING.md,
	borderRadius: RADIUS.md,
  },
  disabled: {
	opacity: 0.4,
  },
  icon: {
	fontSize: 20,
	width: 28,
	textAlign: 'center',
  },
  texts: {
	flex: 1,
	gap: 2,
  },
  label: {
	fontSize: 16,
	fontWeight: '600',
  },
  description: {
	fontSize: 12,
  },
});
