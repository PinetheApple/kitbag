import { describe, expect, it } from 'vitest';

import type { Degree } from '@kitbag/core-theory';

import {
  advance,
  answerQuestion,
  endSession,
  idleSession,
  pickDegree,
  replayOrder,
  startSession,
  type EarSession,
} from './session.ts';
import { OPEN_SESSION, type EarSettings } from './settings.ts';

const SETTINGS: EarSettings = {
  key: { tonic: 'A', mode: 'major' },
  reference: 'drone',
  kind: 'notes',
  degrees: [1, 2, 3, 4, 5, 6],
  labels: 'numbers',
  length: 20,
  intro: 'degrees',
};

function rngFor(degree: Degree, degrees = SETTINGS.degrees): () => number {
  return () => (degrees.indexOf(degree) + 0.5) / degrees.length;
}

function asking(degree: Degree, settings = SETTINGS): EarSession {
  return startSession(idleSession(settings), rngFor(degree, settings.degrees));
}

function answerRight(session: EarSession, next: Degree): EarSession {
  return advance(answerQuestion(session, session.question ?? 1), rngFor(next));
}

function play(pairs: readonly [Degree, Degree][]): EarSession {
  let s = idleSession(SETTINGS);
  for (const [asked, given] of pairs) {
    s =
      s.phase === 'idle'
        ? startSession(s, rngFor(asked))
        : advance(s, rngFor(asked));
    s = answerQuestion(s, given);
  }
  return s;
}

describe('pickDegree', () => {
  it('maps the rng across the degrees in play only', () => {
    expect(pickDegree([2, 5, 6], () => 0)).toBe(2);
    expect(pickDegree([2, 5, 6], () => 0.5)).toBe(5);
    expect(pickDegree([2, 5, 6], () => 0.999999)).toBe(6);
    expect(pickDegree([2, 5, 6], () => 1)).toBe(6);
  });

  it('refuses an empty set', () => {
    expect(() => pickDegree([], () => 0)).toThrow();
  });
});

describe('answering', () => {
  it('starts on question 1', () => {
    expect(asking(5)).toMatchObject({
      phase: 'asking',
      question: 5,
      questionNumber: 1,
    });
  });

  it('scores a right answer and moves to the next question', () => {
    const right = answerQuestion(asking(5), 5);
    expect(right.phase).toBe('right');
    expect(right.tally).toMatchObject({
      asked: 1,
      right: 1,
      streak: 1,
      bestStreak: 1,
    });
    expect(advance(right, rngFor(3))).toMatchObject({
      phase: 'asking',
      question: 3,
      questionNumber: 2,
    });
  });

  it('reveals a wrong answer, replays both, then moves to a new question', () => {
    const wrong = answerQuestion(asking(5), 4);
    expect(wrong).toMatchObject({ phase: 'wrong', question: 5, answer: 4 });
    expect(wrong.tally).toMatchObject({ asked: 1, right: 0, streak: 0 });
    expect(replayOrder(wrong)).toEqual([4, 5]);

    const next = advance(wrong, rngFor(2));
    expect(next).toMatchObject({
      phase: 'asking',
      question: 2,
      questionNumber: 2,
      answer: null,
    });
    expect(answerQuestion(next, 2).tally).toMatchObject({
      asked: 2,
      right: 1,
      streak: 1,
    });
  });

  it('counts right, asked and streak across right and wrong answers', () => {
    const rights: [Degree, Degree][] = [
      [1, 1],
      [2, 2],
      [3, 3],
    ];
    let s = play([...rights, [4, 4], [6, 5], ...rights]);
    expect(s.tally).toMatchObject({
      asked: 8,
      right: 7,
      streak: 3,
      bestStreak: 4,
    });
    expect(advance(s, rngFor(5)).questionNumber).toBe(9);
    s = play([...rights, [4, 4], [6, 5], ...rights, [5, 5]]);
    expect(s.tally).toMatchObject({
      asked: 9,
      right: 8,
      streak: 4,
      bestStreak: 4,
    });
    s = answerQuestion(advance(s, rngFor(5)), 4);
    expect(s.tally).toMatchObject({
      asked: 10,
      right: 8,
      streak: 0,
      bestStreak: 4,
    });
  });

  it('ignores answers outside a question', () => {
    const idle = idleSession(SETTINGS);
    expect(answerQuestion(idle, 3)).toBe(idle);
    const right = answerQuestion(asking(5), 5);
    expect(answerQuestion(right, 4)).toBe(right);
    const wrong = answerQuestion(asking(5), 4);
    expect(answerQuestion(wrong, 5)).toBe(wrong);
  });
});

describe('per-degree tally', () => {
  it('scores each question once and records what was heard', () => {
    const s = play([
      [6, 5],
      [6, 5],
      [6, 6],
    ]);
    expect(s.tally.byDegree).toEqual([{ degree: 6, asked: 3, right: 1 }]);
    expect(s.tally.confusions).toEqual([{ degree: 6, heardAs: 5, count: 2 }]);
  });
});

describe('session length', () => {
  it('finishes after the last question whether it was right or wrong', () => {
    let s = asking(1, { ...SETTINGS, length: 20 });
    for (let i = 1; i < 20; i += 1) s = answerRight(s, 1);
    expect(s).toMatchObject({ phase: 'asking', questionNumber: 20 });
    expect(advance(answerQuestion(s, 1), rngFor(1)).phase).toBe('done');
    const wrong = answerQuestion(s, 2);
    expect(wrong.phase).toBe('wrong');
    expect(advance(wrong, rngFor(1)).phase).toBe('done');
  });

  it('never finishes an open session until it is ended', () => {
    let s = asking(1, { ...SETTINGS, length: OPEN_SESSION });
    for (let i = 0; i < 60; i += 1) s = answerRight(s, 1);
    expect(s.phase).toBe('asking');
    expect(endSession(s).phase).toBe('done');
  });
});
