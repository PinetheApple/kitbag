import { describe, expect, it } from 'vitest';

import { toggleDegree } from './settings.ts';

describe('toggleDegree', () => {
  it('adds a degree in order and removes an enabled one', () => {
    expect(toggleDegree([1, 5], 3)).toEqual([1, 3, 5]);
    expect(toggleDegree([1, 3, 5], 3)).toEqual([1, 5]);
  });

  it('keeps the last enabled degree', () => {
    const last = [4] as const;
    expect(toggleDegree(last, 4)).toBe(last);
  });
});
