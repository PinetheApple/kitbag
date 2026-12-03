import {
  confirmHaptic,
  readBarPhase,
  readCurrentBeat,
  readCurrentBpm,
  rejectHaptic,
} from '@kitbag/core-native';
import type { ToolHost } from '@kitbag/core-plugin-api';
import { createToolStore } from '@kitbag/core-state';

import { a4 } from './a4.ts';
import { tone } from './tone.ts';
import { tuner } from './tuner.ts';

export const toolHost: Omit<ToolHost, 'listening' | 'metronome'> = {
  engine: {
    reads: {
      barPhase: readBarPhase,
      currentBeat: readCurrentBeat,
      currentBpm: readCurrentBpm,
    },
  },
  store: { createToolStore },
  tone,
  tuner,
  a4,
  haptics: { confirm: confirmHaptic, reject: rejectHaptic },
};
