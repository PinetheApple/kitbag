import type { ToolHost } from '@kitbag/core-plugin-api';
import { useFrameCallback } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

export function usePitchFrame(host: ToolHost) {
  const { cents } = host.tuner.reads;
  const store = host.store.createToolStore({ cents: 0 });

  useFrameCallback(() => {
    'worklet';
    scheduleOnRN(store.setState, { cents: cents() });
  });

  return store;
}
