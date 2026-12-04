import {
  KB_DEFAULT_SOUNDS,
  KB_SUBDIVISION_BOUNDS,
  type KitbagCommandsSpec,
} from '@kitbag/core-native';
import type { StoreApi } from 'zustand/vanilla';

import { DEFAULT_TRAINER_BARS, metronomeStore } from '../metronome/store.ts';
import type { MixerRuntime } from './runtime.ts';

type SongMeterCommands = Pick<
  KitbagCommandsSpec,
  'setSubdivision' | 'setBarMute'
>;

interface CountSlice {
  readonly countEndFrame: number | null;
}

export function sendSongMeter(commands: SongMeterCommands): void {
  commands.setSubdivision(KB_SUBDIVISION_BOUNDS.min);
  commands.setBarMute(false, DEFAULT_TRAINER_BARS, DEFAULT_TRAINER_BARS);
}

export function stemSongPattern(
  store: Pick<StoreApi<CountSlice>, 'subscribe'>,
  runtimeOf: () => Pick<MixerRuntime, 'commands'>,
): () => void {
  const send = () => {
    const { commands } = runtimeOf();
    sendSongMeter(commands);
    commands.setSounds(KB_DEFAULT_SOUNDS.normal, KB_DEFAULT_SOUNDS.accent);
    metronomeStore.getState().owePattern();
  };
  store.subscribe(({ countEndFrame }, previous) => {
    if (countEndFrame === null || countEndFrame === previous.countEndFrame)
      return;
    send();
  });
  return send;
}
