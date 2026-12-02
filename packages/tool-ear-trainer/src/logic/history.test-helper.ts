import type { EarSessionRecord } from './history.ts';
import { MS_PER_DAY } from './progress.ts';
import type { DegreeTally } from './tally.ts';

export const NOW = Date.UTC(2026, 11, 2, 9, 41);

export function daysAgo(days: number): number {
  return NOW - days * MS_PER_DAY;
}

export function record(
  id: string,
  startedAt: number,
  overrides: Partial<EarSessionRecord> = {},
): EarSessionRecord {
  const byDegree: DegreeTally[] = overrides.byDegree
    ? [...overrides.byDegree]
    : [];
  return {
    id,
    startedAt,
    endedAt: startedAt + 60_000,
    key: { tonic: 'A', mode: 'major' },
    reference: 'drone',
    kind: 'notes',
    degrees: [1, 2, 3, 4, 5, 6],
    labels: 'numbers',
    length: 20,
    asked: 20,
    right: 18,
    bestStreak: 11,
    confusions: [],
    ...overrides,
    byDegree,
  };
}
