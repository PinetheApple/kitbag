import { describe, expect, it } from 'vitest';

import { countPending, hostStarted, playingOrCounting } from './countIn.ts';

const COUNT_END = 4800;
const BEFORE_END = COUNT_END - 1;
const PLAYING = 1;
const STOPPED = 0;

describe('countPending', () => {
  it('treats only frames before the count end as pending', () => {
    expect(countPending(COUNT_END, BEFORE_END)).toBe(true);
    expect(countPending(COUNT_END, COUNT_END)).toBe(false);
    expect(countPending(null, BEFORE_END)).toBe(false);
  });
});

describe('playingOrCounting', () => {
  it('counts a stopped mixer as playing until the count-in ends', () => {
    expect(playingOrCounting(STOPPED, COUNT_END, BEFORE_END)).toBe(true);
    expect(playingOrCounting(STOPPED, COUNT_END, COUNT_END)).toBe(false);
  });

  it('follows the mixer when no count-in runs', () => {
    expect(playingOrCounting(STOPPED, null, 0)).toBe(false);
    expect(playingOrCounting(PLAYING, null, COUNT_END)).toBe(true);
  });
});

describe('hostStarted', () => {
  it('reads the mixer flag and rendered frames from the host', () => {
    const host = { mixer_playing: STOPPED, frames_rendered: BEFORE_END };
    expect(hostStarted(host, COUNT_END)).toBe(true);
    expect(
      hostStarted({ ...host, frames_rendered: COUNT_END }, COUNT_END),
    ).toBe(false);
    expect(hostStarted({ ...host, mixer_playing: PLAYING }, null)).toBe(true);
  });
});

describe('the count-in readers', () => {
  it.each([countPending, playingOrCounting, hostStarted])(
    '%o is worklet-marked',
    (read) => {
      expect(String(read)).toMatch(
        /^function \w+\([^)]*\) \{\s*['"]worklet['"]/,
      );
    },
  );
});
