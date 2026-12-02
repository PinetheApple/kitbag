import { describe, expect, it } from 'vitest';

import { BAND_LADDER_CENTS, isInBand, isTopBand, nextBand } from './bands.ts';

describe('band ladder', () => {
  it('tightens ±15 to ±10 to ±5 and stays at ±5', () => {
    expect(nextBand(15)).toBe(10);
    expect(nextBand(10)).toBe(5);
    expect(nextBand(5)).toBe(5);
  });

  it('has ±5 as its only top band', () => {
    expect(BAND_LADDER_CENTS.map(isTopBand)).toEqual([false, false, true]);
  });

  it('counts the band edge as in band and anything past it as out', () => {
    expect(isInBand(10, 10)).toBe(true);
    expect(isInBand(-10, 10)).toBe(true);
    expect(isInBand(10.01, 10)).toBe(false);
    expect(isInBand(-10.01, 10)).toBe(false);
  });
});
