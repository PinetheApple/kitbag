import { useState } from 'react';
import { useAnimatedReaction, type SharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

export function useHeardNothing(noSound: SharedValue<boolean>): boolean {
  const [heardNothing, setHeardNothing] = useState(false);
  useAnimatedReaction(
    () => noSound.value,
    (now, before) => {
      if (now !== before) scheduleOnRN(setHeardNothing, now);
    },
  );
  return heardNothing;
}
