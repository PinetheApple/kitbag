import type { ToolTone } from '@kitbag/core-plugin-api';
import { useCallback, useEffect, useMemo, useRef } from 'react';

import { ignore, type Timer } from '../async.ts';
import type { Sound } from './sounds.ts';

export type OnSound = (at: number) => void;

export interface ToneSequence {
  readonly play: (
    rootMidi: number,
    sounds: readonly Sound[],
    onSound?: OnSound,
  ) => void;
  readonly silence: () => void;
}

interface Chain {
  timer: Timer | null;
  run: number;
}

function articulate(
  tone: ToolTone,
  rootMidi: number,
  sound: Sound,
): Promise<unknown> {
  const { note } = tone.constants.voices;
  tone.setNote(note, rootMidi).catch(ignore);
  tone.setInterval(note, sound.interval).catch(ignore);
  tone.setVoicing(note, sound.voicing).catch(ignore);
  return tone.play(note, sound.lengthMs).catch(ignore);
}

export function useToneSequence(tone: ToolTone): ToneSequence {
  const chain = useRef<Chain>({ timer: null, run: 0 });

  const cancel = useCallback(() => {
    const box = chain.current;
    if (box.timer !== null) clearTimeout(box.timer);
    box.timer = null;
    box.run += 1;
  }, []);

  const play = useCallback(
    (rootMidi: number, sounds: readonly Sound[], onSound?: OnSound) => {
      cancel();
      const box = chain.current;
      const { run } = box;
      const issue = (at: number, delayMs: number) => {
        const sound = sounds[at];
        if (sound === undefined) return;
        box.timer = setTimeout(() => {
          box.timer = null;
          void articulate(tone, rootMidi, sound).then(() => {
            if (box.run !== run) return;
            onSound?.(at);
            const following = sounds[at + 1];
            if (following !== undefined)
              issue(at + 1, following.atMs - sound.atMs);
          });
        }, delayMs);
      };
      issue(0, sounds[0]?.atMs ?? 0);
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
