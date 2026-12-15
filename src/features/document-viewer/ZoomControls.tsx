import { Pressable, StyleSheet, Text, View } from 'react-native';

import { RADIUS, SPACING } from '../../shared/ui/theme';
import { useTheme } from '../../shared/ui/themeContext';
import { formatZoom, isFitZoom, MAX_ZOOM, MIN_ZOOM } from './zoom';

interface ZoomControlsProps {
  zoom: number;
  disabled: boolean;
  onZoomOut: () => void;
  onZoomIn: () => void;
  onReset: () => void;
}

/**
 * Floating zoom buttons over the document. Tapping the percentage fits the page width again.
 */
export function ZoomControls({ zoom, disabled, onZoomOut, onZoomIn, onReset }: ZoomControlsProps) {
  const { theme } = useTheme();
  const { colors } = theme;
  const isFitted = isFitZoom(zoom);

  const renderButton = (label: string, accessibilityLabel: string, isDisabled: boolean, onPress: () => void) => (
	<Pressable
	  accessibilityRole="button"
	  accessibilityLabel={accessibilityLabel}
	  accessibilityState={{ disabled: isDisabled }}
	  disabled={isDisabled}
	  onPress={onPress}
	  hitSlop={6}
	  style={({ pressed }) => [styles.button, pressed && styles.pressed, isDisabled && styles.disabled]}
	>
	  <Text style={[styles.buttonText, { color: colors.text }]}>{label}</Text>
	</Pressable>
  );

  return (
	<View style={[styles.container, { backgroundColor: colors.surface, borderColor: colors.border }]}>
	  {renderButton('−', 'Diminuir zoom', disabled || zoom <= MIN_ZOOM, onZoomOut)}
	  <Pressable
		accessibilityRole="button"
		accessibilityLabel={isFitted ? 'Zoom ajustado à largura' : 'Ajustar à largura da tela'}
		disabled={disabled || isFitted}
		onPress={onReset}
		hitSlop={6}
		style={({ pressed }) => [styles.label, pressed && styles.pressed]}
	  >
		<Text style={[styles.labelText, { color: isFitted ? colors.textSecondary : colors.primary }]}>
		  {isFitted ? '↔ ' : ''}
		  {formatZoom(zoom)}
		</Text>
	  </Pressable>
	  {renderButton('+', 'Aumentar zoom', disabled || zoom >= MAX_ZOOM, onZoomIn)}
	</View>
  );
}

const styles = StyleSheet.create({
  container: {
	position: 'absolute',
	right: SPACING.md,
	bottom: SPACING.md,
	flexDirection: 'row',
	alignItems: 'center',
	borderRadius: RADIUS.pill,
	borderWidth: 1,
	paddingHorizontal: SPACING.xs,
	elevation: 4,
	shadowColor: '#000000',
	shadowOpacity: 0.2,
	shadowRadius: 4,
	shadowOffset: { width: 0, height: 2 },
  },
  button: {
	width: 40,
	height: 40,
	alignItems: 'center',
	justifyContent: 'center',
  },
  buttonText: {
	fontSize: 22,
	fontWeight: '700',
  },
  label: {
	minWidth: 64,
	height: 40,
	alignItems: 'center',
	justifyContent: 'center',
  },
  labelText: {
	fontSize: 13,
	fontWeight: '700',
  },
  pressed: {
	opacity: 0.6,
  },
  disabled: {
	opacity: 0.3,
  },
});
