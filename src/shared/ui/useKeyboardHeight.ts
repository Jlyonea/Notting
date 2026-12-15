import { useEffect, useState } from 'react';
import { Keyboard } from 'react-native';

/** Height of the on-screen keyboard, or 0 while it is hidden. */
export function useKeyboardHeight(): number {
  const [height, setHeight] = useState(0);
  useEffect(() => {
	const showSubscription = Keyboard.addListener('keyboardDidShow', (event) => setHeight(event.endCoordinates.height));
	const hideSubscription = Keyboard.addListener('keyboardDidHide', () => setHeight(0));
	return () => {
	  showSubscription.remove();
	  hideSubscription.remove();
	};
  }, []);
  return height;
}
