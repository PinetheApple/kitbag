import type { ToolHost } from '@kitbag/core-plugin-api';
import { useFrameCallback } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

export function usePitchFrame(host: ToolHost) {
  const { tone } = host;
  const store = host.store.createToolStore({ sounding: false });

  useFrameCallback(() => {
    'worklet';
    const sounding = tone.reads.sounding(tone.constants.voices.drone);
    scheduleOnRN(store.setState, { sounding });
  });

  return store;
}
