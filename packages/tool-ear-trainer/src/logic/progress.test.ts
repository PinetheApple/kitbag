import { describe, expect, it } from 'vitest';

import type { Degree } from '@kitbag/core-plugin-api';

import { daysAgo, NOW, record } from './history.test-helper.ts';
import {
  dailyPercents,
  DAILY_GRAPH_DAYS,
  degreeProgress,
  mostHeardAs,
  sessionPercents,
  weakestDegrees,
  weekBeforePercent,
  windowPercent,
} from './progress.ts';
import type { DegreeTally } from './tally.ts';

function tallies(rows: readonly [Degree, number, number][]): DegreeTally[] {
  return rows.map(([degree, right, asked]) => ({ degree, right, asked }));
}

const CURRENT = record('now', daysAgo(1), {
  byDegree: tallies([
    [1, 24, 25],
    [4, 79, 100],
    [6, 62, 100],
    [7, 58, 100],
  ]),
  confusions: [
    { degree: 6, heardAs: 5, count: 30 },
    { degree: 6, heardAs: 4, count: 8 },
    { degree: 7, heardAs: 1, count: 40 },
  ],
});
const PREVIOUS = record('old', daysAgo(40), {
  byDegree: tallies([
    [1, 94, 100],
    [4, 67, 100],
  ]),
});
const CHORDS = record('chords', daysAgo(2), {
  kind: 'chords',
  byDegree: tallies([[2, 0, 10]]),
  confusions: [{ degree: 6, heardAs: 1, count: 99 }],
});
const HISTORY = [CURRENT, CHORDS, PREVIOUS];

describe('degreeProgress', () => {
  const rows = degreeProgress(HISTORY, 'notes', NOW);

  it('gives accuracy over the last four weeks and the change from the four before', () => {
    expect(rows.find((r) => r.degree === 1)).toEqual({
      degree: 1,
      percent: 96,
      change: 2,
      weak: false,
    });
    expect(rows.find((r) => r.degree === 4)).toEqual({
      degree: 4,
      percent: 79,
      change: 12,
      weak: false,
    });
  });

  it('flags the weak degrees', () => {
    expect(rows.find((r) => r.degree === 6)).toMatchObject({
      percent: 62,
      weak: true,
    });
    expect(weakestDegrees(rows)).toEqual([6, 7]);
  });

  it('shows nothing for a degree never asked and keeps chords apart', () => {
    expect(rows.find((r) => r.degree === 2)).toEqual({
      degree: 2,
      percent: null,
      change: null,
      weak: false,
    });
    expect(weakestDegrees(degreeProgress(HISTORY, 'chords', NOW))).toEqual([2]);
  });
});

describe('mostHeardAs', () => {
  it('names the most common wrong answer per degree', () => {
    expect(mostHeardAs(HISTORY, 'notes', 6, NOW)).toBe(5);
    expect(mostHeardAs(HISTORY, 'notes', 7, NOW)).toBe(1);
    expect(mostHeardAs(HISTORY, 'notes', 3, NOW)).toBeNull();
  });
});

describe('session trends', () => {
  const history = [
    record('c', daysAgo(1), { right: 18 }),
    record('b', daysAgo(3), { right: 15 }),
    record('a', daysAgo(10), { right: 14 }),
    record('gone', daysAgo(30), { right: 0 }),
  ];

  it('lists right per session oldest first, inside the window', () => {
    expect(sessionPercents(history, NOW)).toEqual([70, 75, 90]);
    expect(windowPercent(history, NOW)).toBe(78);
  });

  it('compares a session with the week before it, excluding itself', () => {
    const latest = record('c', daysAgo(1), { right: 18 });
    expect(weekBeforePercent([latest, ...history.slice(1)], latest)).toBe(75);
    expect(weekBeforePercent([latest], latest)).toBeNull();
  });

  it('draws fourteen days ending today', () => {
    const dayOf = (ms: number) => new Date(ms).toISOString().slice(0, 10);
    const days = dailyPercents(history, '2026-12-02', dayOf);
    expect(days).toHaveLength(DAILY_GRAPH_DAYS);
    expect(days.at(-1)).toEqual({ day: '2026-12-02', percent: null });
    expect(days.at(-2)).toEqual({ day: '2026-12-01', percent: 90 });
    expect(days.find((d) => d.day === '2026-11-22')?.percent).toBe(70);
  });

  it('steps calendar days across a daylight-saving change', () => {
    const newYork = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'America/New_York',
    });
    const dayOf = (ms: number) => newYork.format(ms);
    const lateOnChangeDay = Date.UTC(2026, 10, 2, 4, 30);
    const days = dailyPercents(
      [record('late', lateOnChangeDay, { right: 10 })],
      '2026-11-08',
      dayOf,
    );
    expect(days.map((d) => d.day)).toEqual([
      '2026-10-26',
      '2026-10-27',
      '2026-10-28',
      '2026-10-29',
      '2026-10-30',
      '2026-10-31',
      '2026-11-01',
      '2026-11-02',
      '2026-11-03',
      '2026-11-04',
      '2026-11-05',
      '2026-11-06',
      '2026-11-07',
      '2026-11-08',
    ]);
    expect(days.find((d) => d.day === '2026-11-01')?.percent).toBe(50);
  });
});
