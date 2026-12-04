import { describe, expect, it } from 'vitest';

import type { EarSessionRecord, HoldSessionRecord } from './history.ts';
import { validHistory, type HistoryBounds } from './savedHistory.ts';

const BOUNDS: HistoryBounds = {
  intervalCount: 13,
  noteBounds: { min: 0, max: 127 },
};

const hold: HoldSessionRecord = {
  id: 'h',
  startedAtMs: 2,
  target: { intervalIndex: 7, rootMidi: 57 },
  mode: 'singOrPlay',
  bestBand: 10,
  leanCents: null,
  sessionSeconds: 100,
  inBandSeconds: 60,
  pitchedSeconds: 90,
  longestHoldSeconds: 4.5,
  cleanHolds: 2,
};

const ear: EarSessionRecord = {
  id: 'e',
  startedAtMs: 1,
  target: { intervalIndex: 7, rootMidi: 57 },
  mode: 'tuneByEar',
  bestBand: 15,
  leanCents: -1.5,
  answered: 3,
  inBandCount: 2,
  score: 160,
  averageMissCents: 9,
  bestStreak: 2,
};

describe('saved history', () => {
  it('keeps a history that is all valid as it is', () => {
    const saved = [hold, ear];
    expect(validHistory(saved, BOUNDS)).toBe(saved);
  });

  it('reads anything but a list as no history', () => {
    expect(validHistory(null, BOUNDS)).toEqual([]);
    expect(validHistory({ 0: hold }, BOUNDS)).toEqual([]);
    expect(validHistory('sessions', BOUNDS)).toEqual([]);
  });

  it('drops records it cannot read and keeps the rest', () => {
    const unreadable = [
      null,
      42,
      { ...hold, mode: 'sightRead' },
      { ...hold, id: 7 },
      { ...hold, bestBand: 7 },
      { ...hold, target: null },
      { ...hold, target: { intervalIndex: 13, rootMidi: 57 } },
      { ...hold, target: { intervalIndex: 7, rootMidi: 128 } },
      { ...hold, leanCents: 'sharp' },
      { ...hold, inBandSeconds: -1 },
      { ...ear, score: Number.NaN },
      { ...ear, answered: undefined },
    ];
    expect(validHistory([ear, ...unreadable, hold], BOUNDS)).toEqual([
      ear,
      hold,
    ]);
  });
});
