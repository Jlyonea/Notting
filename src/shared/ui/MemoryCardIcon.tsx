import { StyleSheet, View } from 'react-native';

interface MemoryCardIconProps {
  /** Color of the card. */
  color: string;
  /** Color behind the icon, used for the cut corner and the contacts. */
  backgroundColor: string;
  size?: number;
}

const CONTACT_COUNT = 3;

/**
 * Memory card drawn with views (there is no emoji for it): a card with the top right corner cut and contacts on top.
 */
export function MemoryCardIcon({ color, backgroundColor, size = 18 }: MemoryCardIconProps) {
  const corner = size * 0.42;
  return (
	<View style={[styles.card, { width: size * 0.78, height: size, borderRadius: size * 0.1, backgroundColor: color }]}>
	  <View
		style={[
		  styles.corner,
		  { width: corner, height: corner, top: -corner / 2, right: -corner / 2, backgroundColor },
		]}
	  />
	  <View style={[styles.contacts, { top: size * 0.12, left: size * 0.1, gap: size * 0.06 }]}>
		{Array.from({ length: CONTACT_COUNT }, (_, index) => (
		  <View
			key={index}
			style={{ width: size * 0.09, height: size * 0.26, borderRadius: size * 0.03, backgroundColor }}
		  />
		))}
	  </View>
	</View>
  );
}

const styles = StyleSheet.create({
  card: {
	overflow: 'hidden',
  },
  corner: {
	position: 'absolute',
	transform: [{ rotate: '45deg' }],
  },
  contacts: {
	position: 'absolute',
	flexDirection: 'row',
  },
});
