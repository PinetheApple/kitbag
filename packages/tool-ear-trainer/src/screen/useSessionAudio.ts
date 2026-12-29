import type { ToolTone } from '@kitbag/core-plugin-api';
import type { Degree, Key } from '@kitbag/core-theory';
import { useCallback, useEffect, useMemo, useRef } from 'react';

import type { TrainerDrone } from '../drone.ts';
import type { EarSettings, Reference } from '../logic/settings.ts';
import { rootNear, tonicPitchClass } from './pitch.ts';
import { DRONE_LEAD_MS, questionSounds, type Cue } from './sounds.ts';
import { useLatest } from './useLatest.ts';
import { useToneSequence, type OnSound } from './useToneSequence.ts';

export interface SessionAudio {
  readonly begin: (reference: Reference, key: Key) => number;
  readonly sound: (
    settings: EarSettings,
    degrees: readonly Degree[],
    cue: Cue,
    onSound?: OnSound,
  ) => void;
  readonly stop: () => void;
}

export function useSessionAudio(
  tone: ToolTone,
  drone: TrainerDrone,
): SessionAudio {
  const latestDrone = useLatest(drone);
  const startedDrone = useRef(false);
  const sequence = useToneSequence(tone);

  const begin = useCallback(
    (reference: Reference, key: Key) => {
      if (reference !== 'drone') return 0;
      const now = latestDrone.current;
      now.setRoot(tonicPitchClass(key));
      if (now.on) return 0;
      now.play();
      startedDrone.current = true;
      return DRONE_LEAD_MS;
    },
    [latestDrone],
  );

  const sound = useCallback(
    (
      settings: EarSettings,
      degrees: readonly Degree[],
      cue: Cue,
      onSound?: OnSound,
    ) => {
      const { key, kind } = settings;
      sequence.play(
        rootNear(key, latestDrone.current.rootMidi),
        questionSounds(key, kind, degrees, tone.constants.voicings, cue),
        onSound,
      );
    },
    [sequence, latestDrone, tone],
  );

  const stop = useCallback(() => {
    sequence.silence();
    if (!startedDrone.current) return;
    startedDrone.current = false;
    latestDrone.current.stop();
  }, [sequence, latestDrone]);

  useEffect(() => stop, [stop]);

  return useMemo(() => ({ begin, sound, stop }), [begin, sound, stop]);
}
