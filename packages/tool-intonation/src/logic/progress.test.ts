import { describe, expect, it } from 'vitest';

import type { BandCents } from './bands.ts';
import type {
  EarSessionRecord,
  HoldSessionRecord,
  IntonationHistory,
} from './history.ts';
import {
  bestRatioForTarget,
  historyTotals,
  inBandRatioSince,
  inBandSecondsByDay,
  inBandSeries,
  intervalProgress,
  longestHoldSeconds,
  weakestInterval,
} from './progress.ts';

const DAY = 86_400_000;
const NOW = 100 * DAY;

function hold(
  id: string,
  daysAgo: number,
  intervalIndex: number,
  inBandSeconds: number,
  extra: Partial<HoldSessionRecord> = {},
): HoldSessionRecord {
  return {
    id,
    startedAtMs: NOW - daysAgo * DAY,
    target: { intervalIndex, rootMidi: 57 },
    mode: 'singOrPlay',
    bestBand: 10,
    leanCents: 0,
    sessionSeconds: 100,
    inBandSeconds,
    pitchedSeconds: 100,
    longestHoldSeconds: 3,
    cleanHolds: 0,
    ...extra,
  };
}

function ear(
  id: string,
  inBandCount: number,
  bestBand: BandCents,
): EarSessionRecord {
  return {
    id,
    startedAtMs: NOW - DAY,
    target: { intervalIndex: 7, rootMidi: 57 },
    mode: 'tuneByEar',
    bestBand,
    leanCents: -2,
    answered: 10,
    inBandCount,
    score: 500,
    averageMissCents: 6,
    bestStreak: 4,
  };
}

const history: IntonationHistory = [
  hold('h1', 0, 7, 68, { bestBand: 5, longestHoldSeconds: 6.4 }),
  hold('h2', 2, 4, 40, { leanCents: 8, pitchedSeconds: 50 }),
  ear('e1', 8, 5),
  hold('h3', 3, 4, 48, { leanCents: 4, pitchedSeconds: 100 }),
  hold('h4', 40, 7, 38),
];

describe('progress selectors', () => {
  it('totals sessions, time in band and the best band', () => {
    expect(historyTotals(history)).toEqual({
      sessions: 5,
      inBandSeconds: 68 + 40 + 48 + 38,
      bestBand: 5,
    });
    expect(historyTotals([])).toEqual({
      sessions: 0,
      inBandSeconds: 0,
      bestBand: null,
    });
  });

  it('finds the best in band for a target, per mode', () => {
    const fifth = { intervalIndex: 7, rootMidi: 57 };
    expect(bestRatioForTarget(history, 'singOrPlay', fifth)).toBe(0.68);
    expect(bestRatioForTarget(history, 'tuneByEar', fifth)).toBe(0.8);
    expect(
      bestRatioForTarget(history, 'singOrPlay', { ...fifth, rootMidi: 50 }),
    ).toBeNull();
  });

  it('pools time in band, best band and lean per interval', () => {
    const progress = intervalProgress(history);
    expect(progress).toEqual([
      { intervalIndex: 7, inBandRatio: 0.53, bestBand: 5, leanCents: 0 },
      {
        intervalIndex: 4,
        inBandRatio: 0.44,
        bestBand: 10,
        leanCents: (8 * 50 + 4 * 100) / 150,
      },
    ]);
    expect(weakestInterval(progress)?.intervalIndex).toBe(4);
    expect(weakestInterval([])).toBeNull();
  });

  it('lists in band per Sing or play session, oldest first', () => {
    expect(inBandSeries(history, 3)).toEqual([0.48, 0.4, 0.68]);
  });

  it('picks the newest sessions whatever order the history is in', () => {
    const shuffled = [history[4], history[1], history[3], history[0]].filter(
      (record) => record !== undefined,
    );
    expect(inBandSeries(shuffled, 3)).toEqual([0.48, 0.4, 0.68]);
  });

  it('pools in band over the last four weeks', () => {
    expect(inBandRatioSince(history, NOW)).toBeCloseTo(156 / 300);
  });

  it('finds the longest hold', () => {
    expect(longestHoldSeconds(history)).toBe(6.4);
  });

  it('sums time in band per day', () => {
    const dayOf = (ms: number) => String(Math.floor(ms / DAY));
    expect(inBandSecondsByDay(history, dayOf)).toEqual([
      { day: '100', inBandSeconds: 68 },
      { day: '98', inBandSeconds: 40 },
      { day: '97', inBandSeconds: 48 },
      { day: '60', inBandSeconds: 38 },
    ]);
  });
});
