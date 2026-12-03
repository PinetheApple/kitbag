import { describe, expect, it } from 'vitest';

import {
  clampGrip,
  gripFromDrag,
  missOf,
  stripFraction,
  STRIP_FULL_SCALE_CENTS,
  tickLabelLeft,
  toneDetune,
} from './stripMath.ts';

const BOUNDS = { min: -100, max: 100 };
const ROW = 375;
const REACH = 18;
const FONT_SCALES = [
  { scale: 1, edge: 22, centre: 40, end: 33 },
  { scale: 2, edge: 44, centre: 80, end: 66 },
];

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

  describe.each(FONT_SCALES)('scale labels at font scale $scale', (w) => {
    it('centres each result label on its tick', () => {
      for (const [cents, width] of [
        [-30, w.edge],
        [-15, w.centre],
        [0, w.edge],
      ] as const) {
        const tickX = stripFraction(cents) * ROW;
        const left = tickLabelLeft(tickX, width, ROW, 'centre', REACH);
        expect(left + width / 2).toBeCloseTo(tickX);
      }
    });

    it('pins the end labels to the strip edges', () => {
      expect(tickLabelLeft(0, w.end, ROW, 'start', REACH)).toBe(0);
      expect(tickLabelLeft(ROW, w.end, ROW, 'end', REACH) + w.end).toBe(ROW);
    });

    it('centres a result label past the strip edge into the screen inset', () => {
      const tickX = (w.centre - REACH) / 2;
      expect(tickLabelLeft(tickX, w.centre, ROW, 'centre', REACH)).toBe(
        -REACH / 2,
      );
      expect(
        tickLabelLeft(ROW - tickX, w.centre, ROW, 'centre', REACH) +
          w.centre / 2,
      ).toBe(ROW - tickX);
    });

    it('clamps a centred label only at the content-area edge', () => {
      expect(tickLabelLeft(0, w.centre, ROW, 'centre', REACH)).toBe(-REACH);
      expect(
        tickLabelLeft(ROW, w.centre, ROW, 'centre', REACH) + w.centre,
      ).toBe(ROW + REACH);
    });
  });
});
