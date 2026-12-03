import { describe, expect, it } from 'vitest';

import {
  clampGrip,
  gripFromDrag,
  missOf,
  stripFraction,
  STRIP_FULL_SCALE_CENTS,
  toneDetune,
} from './stripMath.ts';

const BOUNDS = { min: -100, max: 100 };

describe('stripMath', () => {
  it('maps the ±50 ¢ strip onto the width', () => {
    expect(stripFraction(-STRIP_FULL_SCALE_CENTS)).toBe(0);
    expect(stripFraction(0)).toBe(0.5);
    expect(stripFraction(-23)).toBeCloseTo(0.27);
    expect(stripFraction(80)).toBe(1);
  });

  it('turns a drag across the full width into the full 100 ¢ span', () => {
    expect(gripFromDrag(0, -45, 500)).toBeCloseTo(-9);
    expect(gripFromDrag(10, 250, 500)).toBe(STRIP_FULL_SCALE_CENTS);
    expect(gripFromDrag(7, 100, 0)).toBe(7);
  });

  it('keeps the grip on the strip', () => {
    expect(clampGrip(-70)).toBe(-STRIP_FULL_SCALE_CENTS);
  });

  it('detunes the tone by offset plus grip within the engine bounds', () => {
    expect(toneDetune(23, -20, BOUNDS)).toBe(3);
    expect(toneDetune(-40, -50, { min: -80, max: 80 })).toBe(-80);
  });

  it('scores the sounding pitch: offset plus grip, whole cents', () => {
    expect(missOf(23.4, -20)).toBe(3);
    expect(missOf(-18, -4)).toBe(-22);
  });
});
