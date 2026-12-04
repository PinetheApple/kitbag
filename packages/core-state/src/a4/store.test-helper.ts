import { KB_RESULT } from '@kitbag/core-native';

import type { A4Commands } from './runtime.ts';

export const BUSY = KB_RESULT.KB_ERROR_BUSY;

export function makeA4Fakes() {
  const sent: number[] = [];
  const results: number[] = [];
  const commands: A4Commands = {
    tunerSetA4: (hz) => {
      sent.push(hz);
      return Promise.resolve(results.shift() ?? KB_RESULT.KB_OK);
    },
  };
  return { sent, results, commands };
}
