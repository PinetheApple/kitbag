import type { Confusion, Tally } from './tally.ts';

export const PERCENT = 100;

export interface SessionSummary {
  readonly right: number;
  readonly asked: number;
  readonly percent: number | null;
  readonly bestStreak: number;
  readonly topConfusion: Confusion | null;
}

export function percentRight(right: number, asked: number): number | null {
  return asked === 0 ? null : Math.round((right / asked) * PERCENT);
}

function byCountThenDegree(a: Confusion, b: Confusion): number {
  return b.count - a.count || a.degree - b.degree || a.heardAs - b.heardAs;
}

export function topConfusion(
  confusions: readonly Confusion[],
): Confusion | null {
  return [...confusions].sort(byCountThenDegree)[0] ?? null;
}

export function summarize(tally: Tally): SessionSummary {
  return {
    right: tally.right,
    asked: tally.asked,
    percent: percentRight(tally.right, tally.asked),
    bestStreak: tally.bestStreak,
    topConfusion: topConfusion(tally.confusions),
  };
}
