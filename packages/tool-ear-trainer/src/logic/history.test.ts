import { MAX_TOOL_DATA_VALUE_BYTES } from '@kitbag/core-db/src/tool-data-repository.ts';
import { DEGREES } from '@kitbag/core-theory';
import { describe, expect, it } from 'vitest';

import {
  addSession,
  MAX_HISTORY_SESSIONS,
  groupByDay,
  historyTotals,
  removeSession,
  toRecord,
} from './history.ts';
import { daysAgo, record } from './history.test-helper.ts';
import {
  answerQuestion,
  endSession,
  idleSession,
  startSession,
} from './session.ts';
import { LONG_SESSION_QUESTIONS, type EarSettings } from './settings.ts';

const EXERCISE = {
  key: { tonic: 'D', mode: 'major' },
  reference: 'cadence',
  kind: 'chords',
  degrees: [1, 4, 5],
  labels: 'solfege',
  length: 50,
} as const;
const SETTINGS: EarSettings = { ...EXERCISE, intro: 'root' };

describe('toRecord', () => {
  it('keeps the settings and the first-attempt tally', () => {
    const session = answerQuestion(
      startSession(idleSession(SETTINGS), () => 0),
      5,
    );
    const saved = toRecord(session, { id: 's1', startedAt: 10, endedAt: 20 });
    expect(saved).not.toHaveProperty('intro');
    expect(saved).toMatchObject({
      ...EXERCISE,
      id: 's1',
      startedAt: 10,
      endedAt: 20,
      asked: 1,
      right: 0,
      bestStreak: 0,
      byDegree: [{ degree: 1, asked: 1, right: 0 }],
      confusions: [{ degree: 1, heardAs: 5, count: 1 }],
    });
  });
});

describe('toRecord with nothing answered', () => {
  it('records nothing for a session ended before any answer', () => {
    const times = { id: 's0', startedAt: 10, endedAt: 20 };
    const unanswered = startSession(idleSession(SETTINGS), () => 0);
    expect(toRecord(idleSession(SETTINGS), times)).toBeNull();
    expect(toRecord(endSession(unanswered), times)).toBeNull();
  });
});

describe('history reducers', () => {
  it('keeps newest first and replaces a record with the same id', () => {
    const older = record('a', daysAgo(2));
    const newer = record('b', daysAgo(1));
    const history = addSession(addSession([], older), newer);
    expect(history.map((r) => r.id)).toEqual(['b', 'a']);
    expect(
      addSession(history, { ...older, right: 1 }).find((r) => r.id === 'a')
        ?.right,
    ).toBe(1);
  });

  it('removes a record and hands it back for undo', () => {
    const newest = record('b', daysAgo(1));
    const history = [newest, record('a', daysAgo(2))];
    const { history: left, removed } = removeSession(history, 'b');
    expect(left.map((r) => r.id)).toEqual(['a']);
    expect(removed).toBe(newest);
    expect(addSession(left, newest).map((r) => r.id)).toEqual(['b', 'a']);
    expect(removeSession(history, 'zz').removed).toBeNull();
  });
});

describe('historyTotals', () => {
  it('sums right over asked and keeps the best streak', () => {
    const history = [
      record('a', daysAgo(0), { right: 18, asked: 20, bestStreak: 11 }),
      record('b', daysAgo(4), { right: 15, asked: 20, bestStreak: 14 }),
    ];
    expect(historyTotals(history)).toEqual({
      sessions: 2,
      percent: 83,
      bestStreak: 14,
    });
    expect(historyTotals([])).toEqual({
      sessions: 0,
      percent: null,
      bestStreak: 0,
    });
  });
});

describe('groupByDay', () => {
  it('groups sessions under their day with the question count', () => {
    const history = [
      record('a', daysAgo(0)),
      record('b', daysAgo(4)),
      record('c', daysAgo(4) - 3_600_000),
    ];
    const dayOf = (ms: number) => new Date(ms).toISOString().slice(0, 10);
    expect(
      groupByDay(history, dayOf).map((g) => [
        g.day,
        g.sessions.length,
        g.questions,
      ]),
    ).toEqual([
      ['2026-12-02', 1, 20],
      ['2026-11-28', 2, 40],
    ]);
  });
});

const WORST_CASE_COUNT = 9_999;
const WORST_RECORD_SETTINGS: Omit<EarSettings, 'intro'> = {
  key: { tonic: 'E♭', mode: 'minor' },
  reference: 'cadence',
  kind: 'chords',
  degrees: DEGREES,
  labels: 'solfege',
  length: LONG_SESSION_QUESTIONS,
};
const WORST_SETTINGS: EarSettings = {
  ...WORST_RECORD_SETTINGS,
  intro: 'cadence',
};

function worstRecord(index: number) {
  return record(String(Date.UTC(2026, 0, 1) + index), daysAgo(index), {
    ...WORST_RECORD_SETTINGS,
    asked: WORST_CASE_COUNT,
    right: WORST_CASE_COUNT,
    bestStreak: WORST_CASE_COUNT,
    byDegree: DEGREES.map((degree) => ({
      degree,
      asked: WORST_CASE_COUNT,
      right: WORST_CASE_COUNT,
    })),
    confusions: DEGREES.flatMap((degree) =>
      DEGREES.filter((heardAs) => heardAs !== degree).map((heardAs) => ({
        degree,
        heardAs,
        count: WORST_CASE_COUNT,
      })),
    ),
  });
}

function rowBytes(sessions: number): number {
  const history = Array.from({ length: sessions }, (_, i) => worstRecord(i));
  return new TextEncoder().encode(
    JSON.stringify({ settings: WORST_SETTINGS, history }),
  ).length;
}

describe('history cap', () => {
  it('is the most worst-case sessions that fit one tool data row', () => {
    expect(rowBytes(MAX_HISTORY_SESSIONS)).toBeLessThanOrEqual(
      MAX_TOOL_DATA_VALUE_BYTES,
    );
    expect(rowBytes(MAX_HISTORY_SESSIONS + 1)).toBeGreaterThan(
      MAX_TOOL_DATA_VALUE_BYTES,
    );
  });

  it('drops the oldest session once the history is full', () => {
    const full = Array.from({ length: MAX_HISTORY_SESSIONS }, (_, i) =>
      record(String(i), daysAgo(i + 1)),
    );
    const next = addSession(full, record('today', daysAgo(0)));
    expect(next).toHaveLength(MAX_HISTORY_SESSIONS);
    expect(next[0]?.id).toBe('today');
    expect(next.map((r) => r.id)).not.toContain(
      String(MAX_HISTORY_SESSIONS - 1),
    );
  });
});
