import { describe, expect, it } from 'vitest';

import { countPending, playingOrCounting } from './countIn.ts';

const COUNT_END = 4800;
const BEFORE_END = COUNT_END - 1;
const PLAYING = 1;
const STOPPED = 0;

describe('playingOrCounting', () => {
  it('counts a stopped mixer as playing until the count-in ends', () => {
    expect(playingOrCounting(STOPPED, BEFORE_END, COUNT_END)).toBe(true);
    expect(playingOrCounting(STOPPED, COUNT_END, COUNT_END)).toBe(false);
  });

  it('follows the mixer when no count-in runs', () => {
    expect(playingOrCounting(STOPPED, 0, null)).toBe(false);
    expect(playingOrCounting(PLAYING, COUNT_END, null)).toBe(true);
  });

  it('treats only frames before the count end as pending', () => {
    expect(countPending(COUNT_END, BEFORE_END)).toBe(true);
    expect(countPending(COUNT_END, COUNT_END)).toBe(false);
    expect(countPending(null, BEFORE_END)).toBe(false);
  });

  it.each([countPending, playingOrCounting])('%o is worklet-marked', (read) => {
    expect(String(read)).toMatch(/^function \w+\([^)]*\) \{\s*['"]worklet['"]/);
  });
});
