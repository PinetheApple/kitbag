import { describe, expect, it } from 'vitest';

import { detuneOffset } from './offset.ts';

function sequence(...values: number[]): () => number {
  let next = 0;
  return () => values[next++ % values.length] ?? 0;
}

describe('detuneOffset', () => {
  it('starts at the band + 5 ¢ when the draw is 0', () => {
    expect(Math.abs(detuneOffset(15, sequence(0, 0)))).toBe(20);
    expect(Math.abs(detuneOffset(10, sequence(0, 0)))).toBe(15);
    expect(Math.abs(detuneOffset(5, sequence(0, 0)))).toBe(10);
  });

  it('approaches but never passes 40 ¢', () => {
    const top = Math.abs(detuneOffset(15, sequence(0.999999, 0)));
    expect(top).toBeLessThan(40);
    expect(top).toBeCloseTo(40, 4);
  });

  it('spreads the magnitude uniformly between the bounds', () => {
    expect(Math.abs(detuneOffset(10, sequence(0.5, 0)))).toBe(27.5);
  });

  it('takes its sign from a second draw', () => {
    expect(detuneOffset(15, sequence(0, 0.25))).toBe(20);
    expect(detuneOffset(15, sequence(0, 0.75))).toBe(-20);
  });

  it('always lands outside the band and inside 40 ¢', () => {
    for (const band of [15, 10, 5] as const) {
      for (let i = 0; i < 200; i += 1) {
        const offset = Math.abs(detuneOffset(band, Math.random));
        expect(offset).toBeGreaterThanOrEqual(band + 5);
        expect(offset).toBeLessThanOrEqual(40);
      }
    }
  });
});
