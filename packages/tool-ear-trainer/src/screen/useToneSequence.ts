import type { ToolTone } from '@kitbag/core-plugin-api';
import { useCallback, useEffect, useMemo, useRef } from 'react';

import { ignore, type Timer } from '../async.ts';
import type { Sound } from './sounds.ts';

export interface ToneSequence {
  readonly play: (rootMidi: number, sounds: readonly Sound[]) => void;
  readonly silence: () => void;
}

function articulate(tone: ToolTone, rootMidi: number, sound: Sound): void {
  const { note } = tone.constants.voices;
  tone.setNote(note, rootMidi).catch(ignore);
  tone.setInterval(note, sound.interval).catch(ignore);
  tone.setVoicing(note, sound.voicing).catch(ignore);
  tone.play(note, sound.lengthMs).catch(ignore);
}

export function useToneSequence(tone: ToolTone): ToneSequence {
  const pending = useRef<{ timers: Timer[] }>({ timers: [] });

  const cancel = useCallback(() => {
    const box = pending.current;
    for (const timer of box.timers) clearTimeout(timer);
    box.timers = [];
  }, []);

  const play = useCallback(
    (rootMidi: number, sounds: readonly Sound[]) => {
      cancel();
      pending.current.timers = sounds.map((sound) =>
        setTimeout(() => {
          articulate(tone, rootMidi, sound);
        }, sound.atMs),
      );
    },
    [cancel, tone],
  );

  const silence = useCallback(() => {
    cancel();
    tone.stop(tone.constants.voices.note).catch(ignore);
  }, [cancel, tone]);

  useEffect(() => cancel, [cancel]);

  return useMemo(() => ({ play, silence }), [play, silence]);
}
