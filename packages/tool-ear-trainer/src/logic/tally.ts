import type { Degree } from '@kitbag/core-plugin-api';

export interface DegreeTally {
  readonly degree: Degree;
  readonly asked: number;
  readonly right: number;
}

export interface Confusion {
  readonly degree: Degree;
  readonly heardAs: Degree;
  readonly count: number;
}

export interface Tally {
  readonly asked: number;
  readonly right: number;
  readonly streak: number;
  readonly bestStreak: number;
  readonly byDegree: readonly DegreeTally[];
  readonly confusions: readonly Confusion[];
}

export const EMPTY_TALLY: Tally = {
  asked: 0,
  right: 0,
  streak: 0,
  bestStreak: 0,
  byDegree: [],
  confusions: [],
};

function bumpDegree(
  rows: readonly DegreeTally[],
  degree: Degree,
  correct: boolean,
): readonly DegreeTally[] {
  const row = rows.find((r) => r.degree === degree) ?? {
    degree,
    asked: 0,
    right: 0,
  };
  const next = {
    degree,
    asked: row.asked + 1,
    right: row.right + Number(correct),
  };
  return [...rows.filter((r) => r.degree !== degree), next];
}

function bumpConfusion(
  rows: readonly Confusion[],
  degree: Degree,
  heardAs: Degree,
): readonly Confusion[] {
  const same = (r: Confusion) => r.degree === degree && r.heardAs === heardAs;
  const count = (rows.find(same)?.count ?? 0) + 1;
  return [...rows.filter((r) => !same(r)), { degree, heardAs, count }];
}

export function scoreAnswer(
  tally: Tally,
  asked: Degree,
  answered: Degree,
): Tally {
  const correct = asked === answered;
  const streak = correct ? tally.streak + 1 : 0;
  return {
    asked: tally.asked + 1,
    right: tally.right + Number(correct),
    streak,
    bestStreak: Math.max(tally.bestStreak, streak),
    byDegree: bumpDegree(tally.byDegree, asked, correct),
    confusions: correct
      ? tally.confusions
      : bumpConfusion(tally.confusions, asked, answered),
  };
}
