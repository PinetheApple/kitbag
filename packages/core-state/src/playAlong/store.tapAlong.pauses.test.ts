import { afterEach, describe, expect, it, vi } from 'vitest';

import { TAPS_CLEARED } from './tapAlongState.ts';
import { BPM, snapshot } from './store.test-helper.ts';
import {
  BEAT_MS,
  FOUR,
  songAt,
  songMsAt,
  STOP_MS,
  tapAt,
  tapEvery,
  type Fake,
} from './store.tapAlong.test-helper.ts';

const PAUSE_MS = 5000;
const SEEK_TO_MS = 60_000;

afterEach(() => {
  vi.useRealTimers();
});

describe('taps through pauses, seeks and track changes', () => {
  function pausedAt(fake: Fake, atMs: number) {
    vi.advanceTimersByTime(atMs - Date.now());
    fake.report([
      snapshot({
        playing: false,
        positionMs: songMsAt(atMs),
        positionUpdatedAtMs: atMs,
      }),
    ]);
  }

  it('keeps taps through a pause and locks once tapping carries on', () => {
    const fake = songAt();
    tapEvery(fake, BEAT_MS, FOUR);
    const pauseAt = Date.now() + BEAT_MS / 2;
    pausedAt(fake, pauseAt);
    vi.advanceTimersByTime(PAUSE_MS);
    expect(fake.store.getState().tapToLock(Date.now())).toBe(false);
    expect(fake.store.getState().lock).toBeUndefined();
    expect(fake.store.getState().tapAlong.taps).toHaveLength(FOUR);
    const resumeAt = Date.now();
    fake.report([
      snapshot({
        positionMs: songMsAt(pauseAt),
        positionUpdatedAtMs: resumeAt,
      }),
    ]);
    tapAt(fake, resumeAt + BEAT_MS / 2);
    expect(fake.store.getState().tapAlong.taps).toHaveLength(FOUR + 1);
    vi.advanceTimersByTime(STOP_MS);
    expect(fake.store.getState().lock?.bpm).toBe(BPM);
  });

  function reportPauseDroppedPosition(
    fake: Fake,
    atMs: number,
    durationMs = snapshot().durationMs,
  ) {
    vi.advanceTimersByTime(atMs - Date.now());
    fake.report([
      snapshot({
        playing: false,
        speed: 0,
        positionMs: 0,
        positionUpdatedAtMs: atMs,
        durationMs,
      }),
    ]);
  }

  function resumedFrom(fake: Fake, positionMs: number) {
    fake.report([snapshot({ positionMs, positionUpdatedAtMs: Date.now() })]);
  }

  it('keeps taps through a pause reported at position 0 and locks once tapping carries on', () => {
    const fake = songAt();
    tapEvery(fake, BEAT_MS, FOUR);
    const pauseAt = Date.now() + BEAT_MS / 2;
    reportPauseDroppedPosition(fake, pauseAt);
    vi.advanceTimersByTime(PAUSE_MS);
    expect(fake.store.getState().tapAlong.cleared).toBeUndefined();
    expect(fake.store.getState().tapAlong.taps).toHaveLength(FOUR);
    const resumeAt = Date.now();
    resumedFrom(fake, songMsAt(pauseAt));
    tapAt(fake, resumeAt + BEAT_MS / 2);
    expect(fake.store.getState().tapAlong.taps).toHaveLength(FOUR + 1);
    vi.advanceTimersByTime(STOP_MS);
    expect(fake.store.getState().lock?.bpm).toBe(BPM);
  });

  it('keeps taps through a pause report that drops the duration', () => {
    const fake = songAt();
    tapEvery(fake, BEAT_MS, FOUR);
    reportPauseDroppedPosition(fake, Date.now() + BEAT_MS / 2, null);
    expect(fake.store.getState().tapAlong.cleared).toBeUndefined();
    expect(fake.store.getState().tapAlong.taps).toHaveLength(FOUR);
  });

  it('clears the taps when play resumes from the start after a pause reported at position 0', () => {
    const fake = songAt();
    tapEvery(fake, BEAT_MS, 2);
    reportPauseDroppedPosition(fake, Date.now() + BEAT_MS / 2);
    vi.advanceTimersByTime(PAUSE_MS);
    resumedFrom(fake, 0);
    expect(fake.store.getState().tapAlong).toMatchObject({
      taps: [],
      cleared: TAPS_CLEARED.seek,
    });
  });

  it('clears the taps on a seek', () => {
    const fake = songAt();
    tapEvery(fake, BEAT_MS, 2);
    fake.report([
      snapshot({ positionMs: SEEK_TO_MS, positionUpdatedAtMs: Date.now() }),
    ]);
    expect(fake.store.getState().tapAlong).toMatchObject({
      taps: [],
      cleared: TAPS_CLEARED.seek,
    });
  });

  it('clears the taps on a track change', () => {
    const fake = songAt();
    tapEvery(fake, BEAT_MS, 2);
    fake.report([snapshot({ title: 'Next song' })]);
    expect(fake.store.getState().tapAlong).toMatchObject({
      taps: [],
      cleared: TAPS_CLEARED.track,
    });
    vi.advanceTimersByTime(STOP_MS);
    expect(fake.store.getState().lock).toBeUndefined();
  });

  it('keeps the taps through ordinary position reports', () => {
    const fake = songAt();
    tapEvery(fake, BEAT_MS, 2);
    fake.report([
      snapshot({
        positionMs: songMsAt(Date.now()),
        positionUpdatedAtMs: Date.now(),
      }),
    ]);
    expect(fake.store.getState().tapAlong.taps).toHaveLength(2);
  });

  it('starts over on request', () => {
    const fake = songAt();
    tapEvery(fake, BEAT_MS, 2);
    fake.store.getState().startTapsOver();
    expect(fake.store.getState().tapAlong.taps).toEqual([]);
  });
});
