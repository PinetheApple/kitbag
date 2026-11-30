import type { SongRecord } from '@kitbag/core-db';

import type { SongPlayerRuntime } from './runtime.ts';

// Sub-frame rounding from a rate change must never rewrite the stored length.
export const STORED_LENGTH_TOLERANCE_SEC = 0.01;

export function songLength(
  runtimeOf: () => Pick<SongPlayerRuntime, 'library'>,
) {
  let decodedLengthSec: number | null = null;
  return {
    decoded: (record: SongRecord, decodedSec: number) => {
      decodedLengthSec = decodedSec;
      const driftSec = Math.abs(decodedSec - record.durationSec);
      if (driftSec <= STORED_LENGTH_TOLERANCE_SEC) return;
      void runtimeOf().library.correctDuration(record.id, decodedSec);
    },
    played: (record: SongRecord): SongRecord =>
      decodedLengthSec === null
        ? record
        : { ...record, durationSec: decodedLengthSec },
    reset: () => {
      decodedLengthSec = null;
    },
  };
}
