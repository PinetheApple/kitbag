import { describe, expect, it } from 'vitest';

import { closenessScore } from './score.ts';

describe('closenessScore', () => {
  it('scores 100 at the centre', () => {
    expect(closenessScore(0, 15)).toBe(100);
  });

  it('scores 3 ¢ off in a ±15 ¢ band as 80, sharp or flat', () => {
    expect(closenessScore(3, 15)).toBe(80);
    expect(closenessScore(-3, 15)).toBe(80);
  });

  it('falls evenly to 0 at the band edge', () => {
    expect(closenessScore(5, 10)).toBe(50);
    expect(closenessScore(10, 10)).toBe(0);
    expect(closenessScore(2.5, 5)).toBe(50);
  });

  it('scores 0 out of band', () => {
    expect(closenessScore(22, 10)).toBe(0);
    expect(closenessScore(-40, 15)).toBe(0);
  });

  it('reproduces the drawn running total 73 + 60 + 80 = 213', () => {
    const scores = [4, -6, 3].map((miss) => closenessScore(miss, 15));
    expect(scores).toEqual([73, 60, 80]);
  });
});
