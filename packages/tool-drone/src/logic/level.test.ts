import { describe, expect, it } from 'vitest';

import { fractionOfLevel, levelOfFraction, levelPercent } from './level.ts';

const BOUNDS = { min: 0, max: 1 };
const OFFSET = { min: 0.2, max: 0.6 };

describe('volume', () => {
  it('maps the slider across the engine level range', () => {
    expect(levelOfFraction(0.5, OFFSET)).toBeCloseTo(0.4);
    expect(fractionOfLevel(0.4, OFFSET)).toBeCloseTo(0.5);
  });

  it('speaks the level as a percent of the range', () => {
    expect(levelPercent(0.7, BOUNDS)).toBe('70%');
  });
});
