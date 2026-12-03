import { describe, expect, it } from 'vitest';

import { centsFromPure } from './pure.ts';

const ORACLE_RATIOS: readonly (readonly [number, number])[] = [
  [1, 1],
  [16, 15],
  [9, 8],
  [6, 5],
  [5, 4],
  [4, 3],
  [45, 32],
  [3, 2],
  [8, 5],
  [5, 3],
  [16, 9],
  [15, 8],
  [2, 1],
];

function oracleOffset(intervalIndex: number): number {
  const [num, den] = ORACLE_RATIOS[intervalIndex] ?? [1, 1];
  return 1200 * Math.log2(num / den) - 100 * intervalIndex;
}

describe('centsFromPure', () => {
  it('measures a reading against the pure interval, not equal temperament', () => {
    expect(centsFromPure(5, 7, oracleOffset)).toBeCloseTo(3.04, 2);
    expect(centsFromPure(-13.7, 4, oracleOffset)).toBeCloseTo(0, 1);
    expect(centsFromPure(0, 3, oracleOffset)).toBeCloseTo(-15.6, 1);
  });

  it('leaves unison and the octave unchanged', () => {
    expect(centsFromPure(4, 0, oracleOffset)).toBe(4);
    expect(centsFromPure(-4, 12, oracleOffset)).toBeCloseTo(-4, 9);
  });

  it('asks the injected table for the target interval', () => {
    const asked: number[] = [];
    centsFromPure(0, 9, (index) => {
      asked.push(index);
      return 0;
    });
    expect(asked).toEqual([9]);
  });
});
