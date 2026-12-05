import type { BeatDotGridFrame } from '@kitbag/core-design';
import {
  installedHostOrUndefined,
  KB_STOPPED_BEAT,
  syncClickFrame,
  writeIfChanged,
} from '@kitbag/core-native';
import { useEffect, useMemo } from 'react';
import { useFrameCallback, useSharedValue } from 'react-native-reanimated';

const IDLE_BAR_PHASE = 0;
const IDLE_BAR_MUTED = 0;

export function useClickFrame(running: boolean): BeatDotGridFrame {
  const barPhase = useSharedValue(IDLE_BAR_PHASE);
  const currentBeat = useSharedValue<number>(KB_STOPPED_BEAT);
  const barMuted = useSharedValue(IDLE_BAR_MUTED);

  const frame = useFrameCallback(() => {
    'worklet';
    const host = installedHostOrUndefined();
    if (host === undefined) return;
    syncClickFrame(host, barPhase, currentBeat);
    writeIfChanged(barMuted, host.bar_muted);
  }, false);

  useEffect(() => {
    frame.setActive(running);
    if (running) return;
    barPhase.value = IDLE_BAR_PHASE;
    currentBeat.value = KB_STOPPED_BEAT;
    barMuted.value = IDLE_BAR_MUTED;
  }, [frame, running, barPhase, currentBeat, barMuted]);

  return useMemo(
    () => ({ barPhase, currentBeat, barMuted }),
    [barPhase, currentBeat, barMuted],
  );
}
