import { describe, expect, it } from 'vitest';

import { answerEar, startEarSession } from './earSession.ts';
import {
  addSession,
  earRecord,
  holdRecord,
  inBandRatio,
  MAX_HISTORY_SESSIONS,
  nextSessionStart,
  removeSession,
  type HoldSessionRecord,
  type SessionMeta,
} from './history.ts';
import { accumulateHold, startHoldSession } from './holdSession.ts';

const FIFTH_OVER_A3: SessionMeta['target'] = { intervalIndex: 7, rootMidi: 57 };

function recorded(record: HoldSessionRecord | null): HoldSessionRecord {
  if (record === null) throw new Error('expected a hold record');
  return record;
}

function meta(id: string, startedAtMs: number): SessionMeta {
  return { id, startedAtMs, target: FIFTH_OVER_A3 };
}

const held = [
  { centsFromPure: 4, dtSeconds: 3 },
  { centsFromPure: 40, dtSeconds: 1 },
].reduce(accumulateHold, startHoldSession());

describe('session start', () => {
  const NOW = 5000;

  it('starts at the clock when it has moved on', () => {
    expect(nextSessionStart(NOW - 1000, NOW)).toBe(NOW);
  });

  it('steps past the previous start when the clock has not moved', () => {
    expect(nextSessionStart(NOW, NOW)).toBe(NOW + 1);
    expect(nextSessionStart(NOW + 3, NOW)).toBe(NOW + 4);
  });
});

describe('session records', () => {
  it('records a Sing or play session from its summary', () => {
    expect(recorded(holdRecord(held, meta('a', 1)))).toEqual({
      id: 'a',
      startedAtMs: 1,
      target: FIFTH_OVER_A3,
      mode: 'singOrPlay',
      bestBand: 15,
      leanCents: 13,
      sessionSeconds: 4,
      inBandSeconds: 3,
      pitchedSeconds: 4,
      longestHoldSeconds: 3,
      cleanHolds: 0,
    });
  });

  it('records a Tune by ear session and skips one with no answers', () => {
    const answered = [3, -5].reduce(answerEar, startEarSession());
    expect(earRecord(answered, meta('b', 2))).toMatchObject({
      mode: 'tuneByEar',
      bestBand: 15,
      leanCents: -1,
      answered: 2,
      inBandCount: 2,
      score: 80 + 67,
      averageMissCents: 4,
      bestStreak: 2,
    });
    expect(earRecord(startEarSession(), meta('c', 3))).toBeNull();
  });

  it('skips a Sing or play session with no time', () => {
    expect(holdRecord(startHoldSession(), meta('d', 4))).toBeNull();
  });

  it('records the tightest band answered in, not the band tightened into', () => {
    const tightened = [1, 1, 1, 30].reduce(answerEar, startEarSession());
    expect(earRecord(tightened, meta('e', 5))?.bestBand).toBe(15);
    const neverIn = [30].reduce(answerEar, startEarSession(5));
    expect(earRecord(neverIn, meta('f', 6))?.bestBand).toBe(5);
  });

  it('reads in band as time for Sing or play and answers for Tune by ear', () => {
    expect(inBandRatio(recorded(holdRecord(held, meta('a', 1))))).toBe(0.75);
    const ear = earRecord(
      [3, 30].reduce(answerEar, startEarSession()),
      meta('b', 2),
    );
    expect(ear && inBandRatio(ear)).toBe(0.5);
  });
});

describe('history reducers', () => {
  const first = recorded(holdRecord(held, meta('a', 100)));
  const second = recorded(holdRecord(held, meta('b', 200)));

  it('keeps sessions newest first', () => {
    const history = addSession(addSession([], first), second);
    expect(history.map((record) => record.id)).toEqual(['b', 'a']);
  });

  it('replaces a session saved again under the same id', () => {
    const resaved = { ...first, cleanHolds: 9 };
    const history = addSession(addSession([first, second], resaved), resaved);
    expect(history).toHaveLength(2);
    expect(history.find((record) => record.id === 'a')).toBe(resaved);
  });

  it('drops the oldest sessions past the cap on save', () => {
    const history = Array.from({ length: MAX_HISTORY_SESSIONS + 1 }, (_, i) =>
      recorded(holdRecord(held, meta(String(i), i))),
    ).reduce(addSession, []);
    expect(history).toHaveLength(MAX_HISTORY_SESSIONS);
    expect(history.map((record) => record.id)).not.toContain('0');
    expect(history[0]?.id).toBe(String(MAX_HISTORY_SESSIONS));
  });

  it('deletes a session and restores it in place on undo', () => {
    const history = addSession(addSession([], first), second);
    const deleted = removeSession(history, 'b');
    expect(deleted.map((record) => record.id)).toEqual(['a']);
    expect(addSession(deleted, second)).toEqual(history);
  });
});
