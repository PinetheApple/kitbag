import {
  installedHostOrUndefined,
  KB_STOPPED_BEAT,
  syncClickFrame,
} from '@kitbag/core-native';
import {
  useFrameCallback,
  useSharedValue,
  type SharedValue,
} from 'react-native-reanimated';

export interface BeatSweepValues {
  /** bar_phase [0,1) — drives the sweep. */
  readonly barPhase: SharedValue<number>;
  /** current_beat (int; -1 stopped) — drives the LED row. */
  readonly currentBeat: SharedValue<number>;
  /** current_bpm — effective BPM incl. ramp; drives EngineBpmReadout. */
  readonly currentBpm: SharedValue<number>;
}

export function useBeatSweep(): BeatSweepValues {
  const barPhase = useSharedValue(0);
  const currentBeat = useSharedValue(KB_STOPPED_BEAT);
  const currentBpm = useSharedValue(0);

  useFrameCallback(() => {
    'worklet';
    const host = installedHostOrUndefined();
    if (host === undefined) {
      return;
    }
    syncClickFrame(host, barPhase, currentBeat);
    currentBpm.value = host.current_bpm;
  });

  return { barPhase, currentBeat, currentBpm };
}
