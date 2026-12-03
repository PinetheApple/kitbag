import { describe, expect, it } from 'vitest';

import {
  answerEar,
  earSummary,
  isEarSessionDone,
  startEarSession,
  type EarSession,
} from './earSession.ts';

function answerAll(session: EarSession, misses: readonly number[]): EarSession {
  return misses.reduce(answerEar, session);
}

describe('Tune by ear session', () => {
  it('starts open at ±15 ¢ with nothing answered', () => {
    const session = startEarSession();
    expect(session.limit).toBe('open');
    expect(session.band).toBe(15);
    expect(earSummary(session).accuracy).toBeNull();
  });

  it('tightens to ±10 ¢ on the third answer in band in a row', () => {
    const session = answerAll(startEarSession(), [4, -6, 3]);
    expect(session.score).toBe(213);
    expect(session.streak).toBe(3);
    expect(session.band).toBe(10);
    expect(session.last?.band).toBe(15);
  });

  it('scores 0, resets the streak and keeps the band when out of band', () => {
    const session = answerAll(startEarSession(), [4, -6, 3, -22]);
    expect(session.last).toEqual({
      missCents: -22,
      band: 10,
      inBand: false,
      score: 0,
    });
    expect(session.score).toBe(213);
    expect(session.streak).toBe(0);
    expect(session.bestStreak).toBe(3);
    expect(session.band).toBe(10);
  });

  it('needs three more in a row after a miss before tightening', () => {
    const session = answerAll(startEarSession(), [1, 1, 20, 1, 1]);
    expect(session.band).toBe(15);
    expect(answerEar(session, 1).band).toBe(10);
  });

  it('needs three more in band at the new band before tightening again', () => {
    const atTen = answerAll(startEarSession(), [1, 1, 1]);
    expect(answerAll(atTen, [1, 1]).band).toBe(10);
    expect(answerAll(atTen, [1, 1, 1]).band).toBe(5);
  });

  it('never loosens: stays at ±5 ¢ through misses and further runs', () => {
    const atFive = answerAll(startEarSession(), [0, 0, 0, 0, 0, 0]);
    expect(atFive.band).toBe(5);
    expect(answerAll(atFive, [30, 30, 0, 0, 0, 30]).band).toBe(5);
  });

  it('starts from the chosen band', () => {
    expect(answerAll(startEarSession(10), [1, 1, 1]).band).toBe(5);
  });

  it('ends after 10 or 20 answers and ignores answers past the end', () => {
    const ten = answerAll(startEarSession(15, 10), Array(10).fill(30));
    expect(isEarSessionDone(ten)).toBe(true);
    expect(answerEar(ten, 0)).toBe(ten);
    const twenty = answerAll(startEarSession(15, 20), Array(19).fill(30));
    expect(isEarSessionDone(twenty)).toBe(false);
    expect(isEarSessionDone(answerEar(twenty, 30))).toBe(true);
  });

  it('never ends an open session', () => {
    const open = answerAll(startEarSession(), Array(50).fill(30));
    expect(isEarSessionDone(open)).toBe(false);
  });

  it('summarises accuracy, average miss, lean and the band reached', () => {
    const summary = earSummary(
      answerAll(startEarSession(), [4, -6, 3, -22, -4]),
    );
    expect(summary).toEqual({
      answered: 5,
      inBandCount: 4,
      accuracy: 0.8,
      score: 213 + 60,
      averageMissCents: 39 / 5,
      leanCents: -5,
      lean: { direction: 'flat', cents: 5 },
      bandReached: 10,
      bestStreak: 3,
    });
  });

  it('falls back to the start band when never in band', () => {
    const session = answerAll(startEarSession(5), [30, -20]);
    expect(earSummary(session).bandReached).toBe(5);
    expect(earSummary(startEarSession(10)).bandReached).toBe(10);
  });

  it('does not credit a band tightened into but never answered in', () => {
    const session = answerAll(startEarSession(), [1, 1, 1, 30, -30]);
    expect(session.band).toBe(10);
    expect(earSummary(session).bandReached).toBe(15);
  });
});
