import {
  confirmHaptic,
  readBarPhase,
  readCurrentBeat,
  readCurrentBpm,
  rejectHaptic,
} from '@kitbag/core-native';
import type { ToolHost } from '@kitbag/core-plugin-api';

import { a4 } from './a4.ts';
import { practice } from './practice.ts';
import { tone } from './tone.ts';
import { tuner } from './tuner.ts';

export const toolHost: Omit<
  ToolHost,
  | 'listening'
  | 'metronome'
  | 'store'
  | 'data'
  | 'screen'
  | 'useDroneAbsent'
  | 'outputRoute'
> = {
  engine: {
    reads: {
      barPhase: readBarPhase,
      currentBeat: readCurrentBeat,
      currentBpm: readCurrentBpm,
    },
  },
  practice,
  tone,
  tuner,
  a4,
  haptics: { confirm: confirmHaptic, reject: rejectHaptic },
};
