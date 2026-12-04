import {
  KB_DEFAULT_SOUNDS,
  KB_SUBDIVISION_BOUNDS,
  type KitbagCommandsSpec,
} from '@kitbag/core-native';

import { DEFAULT_TRAINER_BARS } from '../metronome/store.ts';

type SongMeterCommands = Pick<
  KitbagCommandsSpec,
  'setSubdivision' | 'setBarMute'
>;

export function sendSongMeter(commands: SongMeterCommands): void {
  commands.setSubdivision(KB_SUBDIVISION_BOUNDS.min);
  commands.setBarMute(false, DEFAULT_TRAINER_BARS, DEFAULT_TRAINER_BARS);
}

export function sendStemSongPattern(
  commands: SongMeterCommands & Pick<KitbagCommandsSpec, 'setSounds'>,
): void {
  sendSongMeter(commands);
  commands.setSounds(KB_DEFAULT_SOUNDS.normal, KB_DEFAULT_SOUNDS.accent);
}
