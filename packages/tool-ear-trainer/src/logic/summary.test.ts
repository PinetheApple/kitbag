import { describe, expect, it } from 'vitest';

import { percentRight, summarize, topConfusion } from './summary.ts';
import { EMPTY_TALLY } from './tally.ts';

describe('summarize', () => {
  it('reads 18 of 20 as 90% with the best streak', () => {
    const summary = summarize({
      ...EMPTY_TALLY,
      asked: 20,
      right: 18,
      bestStreak: 11,
      confusions: [
        { degree: 3, heardAs: 4, count: 1 },
        { degree: 6, heardAs: 5, count: 2 },
      ],
    });
    expect(summary).toEqual({
      right: 18,
      asked: 20,
      percent: 90,
      bestStreak: 11,
      topConfusion: { degree: 6, heardAs: 5, count: 2 },
    });
  });

  it('has no percent and no miss before a question', () => {
    expect(summarize(EMPTY_TALLY)).toMatchObject({
      percent: null,
      topConfusion: null,
    });
    expect(percentRight(0, 0)).toBeNull();
  });

  it('breaks confusion ties by the lower degree', () => {
    expect(
      topConfusion([
        { degree: 7, heardAs: 1, count: 2 },
        { degree: 6, heardAs: 5, count: 2 },
      ]),
    ).toEqual({ degree: 6, heardAs: 5, count: 2 });
  });
});
