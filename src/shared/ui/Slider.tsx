import { useRef, useState } from 'react';
import { PanResponder, StyleSheet, View } from 'react-native';
import type { AccessibilityActionEvent, LayoutChangeEvent } from 'react-native';

import { positionToValue, snapToStep, valueToFraction } from './sliderValue';
import { RADIUS } from './theme';
import { useTheme } from './themeContext';

const THUMB_SIZE = 26;

interface SliderProps {
  value: number;
  min: number;
  max: number;
  step?: number;
  /** Change applied by the screen reader increment and decrement actions. */
  accessibilityStep?: number;
  disabled?: boolean;
  accessibilityLabel: string;
  /** Text read by the screen reader for the current value (e.g. "60%"). */
  accessibilityValueText?: string;
  onChange: (value: number) => void;
}

/**
 * Horizontal slider: drag the thumb or tap the track to jump to a value.
 */
export function Slider(props: SliderProps) {
  const { value, min, max, step = 1, accessibilityStep = step, disabled = false } = props;
  const { theme } = useTheme();
  const [width, setWidth] = useState(0);
  const widthRef = useRef(0);
  const startXRef = useRef(0);
  // The responder is created once; it reads the latest props from here.
  const propsRef = useRef(props);
  propsRef.current = props;

  const updateFromPosition = (x: number) => {
	const current = propsRef.current;
	const next = positionToValue(x - THUMB_SIZE / 2, widthRef.current - THUMB_SIZE, current.min, current.max, current.step);
	if (next !== current.value) {
	  current.onChange(next);
	}
  };

  const panResponder = useRef(
	PanResponder.create({
	  onStartShouldSetPanResponder: () => !propsRef.current.disabled,
	  onMoveShouldSetPanResponder: () => !propsRef.current.disabled,
	  // Keeps the drag when the finger also moves a little up or down inside a scroll view.
	  onPanResponderTerminationRequest: () => false,
	  onPanResponderGrant: (event) => {
		startXRef.current = event.nativeEvent.locationX;
		updateFromPosition(startXRef.current);
	  },
	  onPanResponderMove: (_event, gesture) => updateFromPosition(startXRef.current + gesture.dx),
	}),
  ).current;

  const handleLayout = (event: LayoutChangeEvent) => {
	widthRef.current = event.nativeEvent.layout.width;
	setWidth(event.nativeEvent.layout.width);
  };

  const handleAccessibilityAction = (event: AccessibilityActionEvent) => {
	const direction = event.nativeEvent.actionName === 'increment' ? 1 : event.nativeEvent.actionName === 'decrement' ? -1 : 0;
	if (direction !== 0 && !disabled) {
	  const next = snapToStep(value + direction * accessibilityStep, min, max, step);
	  if (next !== value) {
		props.onChange(next);
	  }
	}
  };

  const fraction = valueToFraction(value, min, max);
  const thumbLeft = fraction * Math.max(0, width - THUMB_SIZE);

  return (
	<View
	  accessible
	  accessibilityRole="adjustable"
	  accessibilityLabel={props.accessibilityLabel}
	  accessibilityState={{ disabled }}
	  accessibilityValue={{ min, max, now: value, text: props.accessibilityValueText }}
	  accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
	  onAccessibilityAction={handleAccessibilityAction}
	  onLayout={handleLayout}
	  style={[styles.container, disabled && styles.disabled]}
	  {...panResponder.panHandlers}
	>
	  <View pointerEvents="none" style={[styles.track, { backgroundColor: theme.colors.border }]}>
		<View
		  style={[styles.fill, { width: `${fraction * 100}%` as `${number}%`, backgroundColor: theme.colors.primary }]}
		/>
	  </View>
	  <View
		pointerEvents="none"
		style={[styles.thumb, { left: thumbLeft, backgroundColor: theme.colors.primary, borderColor: theme.colors.surface }]}
	  />
	</View>
  );
}

const styles = StyleSheet.create({
  container: {
	height: 36,
	justifyContent: 'center',
  },
  disabled: {
	opacity: 0.4,
  },
  track: {
	height: 6,
	marginHorizontal: THUMB_SIZE / 2,
	borderRadius: RADIUS.pill,
	overflow: 'hidden',
  },
  fill: {
	height: '100%',
  },
  thumb: {
	position: 'absolute',
	top: (36 - THUMB_SIZE) / 2,
	width: THUMB_SIZE,
	height: THUMB_SIZE,
	borderRadius: THUMB_SIZE / 2,
	borderWidth: 3,
	elevation: 3,
	shadowColor: '#000000',
	shadowOpacity: 0.25,
	shadowRadius: 2,
	shadowOffset: { width: 0, height: 1 },
  },
});
