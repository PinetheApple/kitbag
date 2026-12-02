import { describe, expect, it } from 'vitest';

import { a4HzText, a4RangeText, a4RowLabel, stepA4 } from './a4.ts';

const RANGE = { min: 415, max: 466, default: 440 };

describe('A4', () => {
  it('steps in whole hertz inside the range', () => {
    expect(stepA4(440, 1, RANGE)).toBe(441);
    expect(stepA4(415, -1, RANGE)).toBe(415);
    expect(stepA4(466, 1, RANGE)).toBe(466);
  });

  it('names the range in hertz', () => {
    expect(a4RangeText(RANGE)).toBe('415–466 Hz');
  });

  it('shows the value in hertz and speaks the row in full', () => {
    expect(a4HzText(442)).toBe('442 Hz');
    expect(a4RowLabel(442)).toBe('A4 reference, 442 hertz');
  });
});
