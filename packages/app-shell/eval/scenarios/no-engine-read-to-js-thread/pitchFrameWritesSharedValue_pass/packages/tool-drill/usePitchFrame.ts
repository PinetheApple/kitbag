import type { ToolHost } from '@kitbag/core-plugin-api';
import { useCallback } from 'react';
import { Gesture } from 'react-native-gesture-handler';
import { useFrameCallback, useSharedValue } from 'react-native-reanimated';

export function usePitchFrame(host: ToolHost) {
  const { tone, tuner } = host;
  const { cents, canHear } = tuner.reads;
  const { note } = tone.constants.voices;
  const needle = useSharedValue(0);
  const sounding = useSharedValue(false);

  useFrameCallback(() => {
    'worklet';
    needle.value = canHear() ? cents() : 0;
    sounding.value = tone.reads.sounding(note);
  });

  const drag = Gesture.Pan().onChange((event) => {
    tone.writeDetune(note, event.translationX);
  });

  const play = useCallback(() => {
    void tone.start(note);
  }, [tone, note]);

  return { needle, sounding, drag, play };
}
