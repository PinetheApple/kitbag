import { describe, expect, it } from 'vitest';

import { leanOf, leanOfMean, ratioOrNull } from './stats.ts';

describe('leanOf', () => {
  it('reads a negative mean as flat of pure', () => {
    expect(leanOf(-2)).toEqual({ direction: 'flat', cents: 2 });
  });

  it('reads a positive mean as sharp of pure', () => {
    expect(leanOf(4)).toEqual({ direction: 'sharp', cents: 4 });
  });

  it('reads zero as pure', () => {
    expect(leanOf(0)).toEqual({ direction: 'pure', cents: 0 });
  });

  it('reads a mean under half a displayed cent as pure', () => {
    expect(leanOf(0.49).direction).toBe('pure');
    expect(leanOf(-0.49).direction).toBe('pure');
    expect(leanOf(0.5).direction).toBe('sharp');
    expect(leanOf(-0.5).direction).toBe('flat');
  });
});

describe('leanOfMean', () => {
  it('is null with no weight and the lean of the mean otherwise', () => {
    expect(leanOfMean(5, 0)).toBeNull();
    expect(leanOfMean(-6, 3)).toEqual({ direction: 'flat', cents: 2 });
  });
});

describe('ratioOrNull', () => {
  it('is null over nothing', () => {
    expect(ratioOrNull(0, 0)).toBeNull();
  });

  it('divides the part by the whole', () => {
    expect(ratioOrNull(12, 16)).toBe(0.75);
  });
});
