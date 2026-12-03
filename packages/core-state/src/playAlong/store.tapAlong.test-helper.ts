import { vi } from 'vitest';

import { BPM, fakePlayAlong, START_MS } from './store.test-helper.ts';

export const SONG_START_MS = 10_000;
export const LEAD_MS = 300;
export const BEAT_MS = 500;
export const FOUR = 4;
export const STOP_MS = 1000;

export type Fake = ReturnType<typeof fakePlayAlong>;

export const songMsAt = (atMs: number) => SONG_START_MS + atMs - START_MS;

export function tapAt(fake: Fake, atMs: number) {
  vi.advanceTimersByTime(atMs - Date.now());
  return fake.store.getState().tapToLock(atMs);
}

export function tapEvery(
  fake: Fake,
  gapMs: number,
  count: number,
  fromMs = START_MS + LEAD_MS,
) {
  for (let tap = 0; tap < count; tap += 1) tapAt(fake, fromMs + tap * gapMs);
}

export function songAt(bpm: number | null = BPM) {
  const fake = fakePlayAlong();
  if (bpm === null) fake.store.setState({ bpm: undefined });
  else fake.store.getState().setBpm(bpm);
  return fake;
}
