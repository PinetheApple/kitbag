import { describe, expect, it } from 'vitest';

import { a4Label, effectiveA4 } from './a4.ts';

const RANGE = { min: 415, max: 466, default: 440 };

describe('A4', () => {
  it('shows the engine default until the user picks one', () => {
    expect(effectiveA4(null, RANGE)).toBe(440);
    expect(effectiveA4(432, RANGE)).toBe(432);
    expect(a4Label(440)).toBe('A4 · 440 Hz');
  });
});
