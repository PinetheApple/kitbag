import { MS_PER_SECOND } from '@kitbag/core-db';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { halvedBpm, doubledBpm } from '../tempoLadder/bpmSteps.ts';
import { ladderRuntime } from '../tempoLadder/ladder.test-helper.ts';
import { songRow } from '../tempoLadder/libraryRows.test-helper.ts';
import { BPM_SOURCE } from '../tempoLadder/sources.ts';
import { TAPS_TO_SET_TEMPO } from '../tapTempo/tapTempo.ts';
import { createTempoLadderStore } from '../tempoLadder/store.ts';
import { UNLOCK_REASON } from './lockOutcome.ts';
import {
  BPM,
  FRAMES_PER_MS,
  fakePlayAlong,
  OTHER_ID,
  PLAY_ALONG,
  SESSION_ID,
  settle,
  snapshot,
  START_MS,
  tapAlongLock,
} from './store.test-helper.ts';

const TAP_AFTER_MS = 300;
const TAP_SONG_SEC = 10.3;
const RETAPPED_SONG_SEC = 10.1;
const LATE_MS = 40;
const FOUR_FOUR_BARS_BACK = 6;
const FOUR_FOUR_BAR_SEC = 2;
const PRECISION = 9;
const OTHER_TRACK_MS = 180_000;

afterEach(() => {
  vi.useRealTimers();
});

function tapped(fake = fakePlayAlong()) {
  fake.store.getState().setBpm(BPM);
  vi.advanceTimersByTime(TAP_AFTER_MS);
  const outcome = tapAlongLock(fake);
  return { ...fake, outcome };
}

describe('tap along to lock', () => {
  it('ignores taps with nothing playing and leaves the engine alone', () => {
    const fake = fakePlayAlong({ sessions: [] });
    fake.store.getState().setBpm(BPM);
    expect(tapAlongLock(fake)).toBe(false);
    expect(fake.store.getState().lock).toBeUndefined();
    expect(fake.calls).toEqual([]);
  });

  it('ignores taps when the app reports no position', () => {
    const fake = fakePlayAlong({ sessions: [snapshot({ positionMs: null })] });
    fake.store.getState().setBpm(BPM);
    expect(tapAlongLock(fake)).toBe(false);
    expect(fake.calls).toEqual([]);
  });

  it('ignores taps while the song is paused', () => {
    const fake = fakePlayAlong({
      sessions: [snapshot({ playing: false, speed: 0 })],
    });
    fake.store.getState().setBpm(BPM);
    expect(tapAlongLock(fake)).toBe(false);
    expect(fake.store.getState().tapAlong.taps).toEqual([]);
    expect(fake.calls).toEqual([]);
  });

  it('puts beat 1 on the tapped song position and locks', () => {
    const { store, outcome } = tapped();
    expect(outcome).toBe(true);
    expect(store.getState().lock).toMatchObject({
      sessionId: SESSION_ID,
      track: { title: 'Song', artist: 'Band', durationMs: 200_000 },
      downbeatSec: TAP_SONG_SEC,
      bpm: BPM,
      lockedAtBoottimeMs: START_MS + TAP_AFTER_MS,
      phaseOffsetMs: 0,
      downbeatShift: 0,
      downbeatShiftAvailable: true,
    });
  });

  it('anchors the tapped downbeat on a bar line at the lock instant', () => {
    const { anchors } = tapped();
    const now = START_MS + TAP_AFTER_MS;
    expect(anchors()).toEqual([
      [FOUR_FOUR_BARS_BACK * FOUR_FOUR_BAR_SEC, now * FRAMES_PER_MS, BPM],
    ]);
  });

  it('anchors at now taps that landed a moment ago', () => {
    const fake = fakePlayAlong();
    fake.store.getState().setBpm(BPM);
    vi.advanceTimersByTime(TAP_AFTER_MS + LATE_MS);
    tapAlongLock(fake, START_MS + TAP_AFTER_MS);
    const [songSec, frame] = fake.anchors()[0] ?? [];
    expect(songSec).toBeCloseTo(
      FOUR_FOUR_BARS_BACK * FOUR_FOUR_BAR_SEC + LATE_MS / MS_PER_SECOND,
      9,
    );
    expect(frame).toBe((START_MS + TAP_AFTER_MS + LATE_MS) * FRAMES_PER_MS);
  });

  it.each([
    [3, 4, 1.5],
    [6, 8, 1.5],
    [7, 8, 1.75],
    [5, 4, 2.5],
  ])('scales the bar by the denominator in %d/%d', (beats, denom, barSec) => {
    const fake = fakePlayAlong();
    fake.store.getState().setBeats(beats, denom);
    const { anchors } = tapped(fake);
    const [songSec] = anchors()[0] ?? [];
    const bars = (songSec ?? Number.NaN) / barSec;
    expect(bars).toBeCloseTo(Math.round(bars), 9);
    expect(songSec).toBeGreaterThanOrEqual(0);
    expect(songSec).toBeLessThanOrEqual(TAP_SONG_SEC + barSec);
  });

  it('picks the tapped session so the lock never jumps apps', () => {
    const other = snapshot({ sessionId: OTHER_ID });
    const fake = fakePlayAlong({ sessions: [snapshot(), other] });
    const { pick } = tapped(fake);
    expect(pick).toHaveBeenCalledWith(SESSION_ID);
  });

  it('re-tapping keeps the slot and moves the downbeat to the new taps', () => {
    const fake = tapped();
    fake.store.getState().keepAccent();
    vi.advanceTimersByTime(TAP_AFTER_MS);
    tapAlongLock(fake);
    expect(fake.store.getState().lock?.downbeatSec).toBeCloseTo(
      RETAPPED_SONG_SEC,
      9,
    );
    expect(fake.commands.playAlongHold).toHaveBeenCalledOnce();
    expect(fake.commands.metronomeSelectSlot).toHaveBeenCalledOnce();
    expect(fake.commands.metronomeSelectSlot).toHaveBeenCalledWith(PLAY_ALONG);
  });

  it('re-anchors at once when the tempo changes while locked', () => {
    const fake = tapped();
    fake.store.getState().setBpm(BPM / 2);
    expect(fake.anchors().at(-1)?.[2]).toBe(BPM / 2);
    expect(fake.store.getState().lock?.bpm).toBe(BPM / 2);
  });
});

describe('a pause while locked from taps', () => {
  const PAUSE_MS = 5000;
  const lockedTrackMs = snapshot().durationMs;

  function reportPauseDroppedPosition(
    fake: ReturnType<typeof tapped>,
    durationMs: number | null,
  ) {
    fake.report([
      snapshot({
        playing: false,
        speed: 0,
        positionMs: 0,
        positionUpdatedAtMs: Date.now(),
        durationMs,
      }),
    ]);
  }

  it('keeps the lock when the player reports position 0 with the pause', () => {
    const fake = tapped();
    reportPauseDroppedPosition(fake, lockedTrackMs);
    expect(fake.store.getState().lock).toBeDefined();
    expect(fake.store.getState().unlockReason).toBeUndefined();
  });

  it('keeps the lock and its track when the pause report drops the duration', () => {
    const fake = tapped();
    reportPauseDroppedPosition(fake, null);
    expect(fake.store.getState().unlockReason).toBeUndefined();
    expect(fake.store.getState().lock?.track.durationMs).toBe(lockedTrackMs);
  });

  it('anchors again on the reported position once play resumes', () => {
    const fake = tapped();
    reportPauseDroppedPosition(fake, null);
    vi.advanceTimersByTime(PAUSE_MS);
    const anchored = fake.anchors().length;
    const resumed = snapshot({ positionUpdatedAtMs: Date.now() });
    fake.report([resumed]);
    expect(fake.store.getState().lock).toBeDefined();
    expect(fake.anchors()).toHaveLength(anchored + 1);
    const [songSec] = fake.anchors().at(-1) ?? [];
    const resumedSec = (resumed.positionMs ?? Number.NaN) / MS_PER_SECOND;
    expect(songSec).toBeCloseTo(
      FOUR_FOUR_BARS_BACK * FOUR_FOUR_BAR_SEC + resumedSec - TAP_SONG_SEC,
      PRECISION,
    );
  });

  it('ends the lock when a differing duration follows a playing report with none', () => {
    const fake = tapped();
    fake.report([snapshot({ durationMs: null })]);
    expect(fake.store.getState().lock).toBeDefined();
    fake.report([snapshot({ durationMs: OTHER_TRACK_MS })]);
    expect(fake.store.getState().lock).toBeUndefined();
    expect(fake.store.getState().unlockReason).toBe(UNLOCK_REASON.trackChanged);
  });

  it('still ends on a new track that reports no duration', () => {
    const fake = tapped();
    fake.report([snapshot({ title: 'Next song', durationMs: null })]);
    expect(fake.store.getState().lock).toBeUndefined();
    expect(fake.store.getState().unlockReason).toBe(UNLOCK_REASON.trackChanged);
  });
});

describe('a tempo entered while locked', () => {
  const ENTERED_BPM = 100;
  const FOUND_BPM = 130;

  it('hands the entered tempo to the tempo ladder', () => {
    const fake = tapped();
    fake.store.getState().setBpm(ENTERED_BPM);
    expect(fake.ladder.ladder.getState().enter).toHaveBeenLastCalledWith(
      ENTERED_BPM,
    );
    expect(fake.ladder.ladder.getState().bpm).toBe(ENTERED_BPM);
  });

  it('keeps the locked tempo when the ladder finds another', () => {
    const fake = tapped();
    fake.store.getState().watchLibrary();
    fake.store.getState().setBpm(ENTERED_BPM);
    fake.ladder.tempo(FOUND_BPM);
    expect(fake.store.getState().lock?.bpm).toBe(ENTERED_BPM);
    expect(fake.store.getState().bpm).toBe(ENTERED_BPM);
  });
});

describe('tempo changes while locked, against the tempo ladder', () => {
  const TAPPED_BPM = 100;
  const TAP_GAP_MS = 600;
  const TYPED_BPM = 90;
  const LIBRARY_GRID = {
    beats: [8.9, 9.4, 9.95, 10.55, 11.2],
    downbeatIndices: [0, 4],
  };
  const LIBRARY_ROW = songRow({
    id: 3,
    title: 'Song',
    artist: 'Band',
    bpm: 113,
    durationSec: 200,
  });

  function onRealLadder() {
    const ladder = createTempoLadderStore(() =>
      ladderRuntime({ rows: [LIBRARY_ROW] }),
    );
    return {
      fake: fakePlayAlong({ ladder, grid: LIBRARY_GRID }),
      tempos: ladder,
    };
  }

  it.each([
    ['halveBpm', halvedBpm],
    ['doubleBpm', doubledBpm],
  ] as const)('%s retimes the lock and names it typed', (action, step) => {
    const real = onRealLadder();
    const fake = tapped(real.fake);
    fake.store.getState()[action]();
    expect(fake.store.getState().lock?.bpm).toBe(step(BPM));
    expect(real.tempos.getState()).toMatchObject({
      bpm: step(BPM),
      source: BPM_SOURCE.manual,
    });
  });

  it('takes a tapped tempo while locked and names it tapped', () => {
    const real = onRealLadder();
    const fake = tapped(real.fake);
    for (let tap = 0; tap < TAPS_TO_SET_TEMPO; tap += 1)
      fake.store.getState().tapTempo(tap * TAP_GAP_MS);
    expect(fake.store.getState().lock?.bpm).toBe(TAPPED_BPM);
    expect(real.tempos.getState().source).toBe(BPM_SOURCE.tap);
  });

  it('credits the library again when its offer is accepted again', async () => {
    const real = onRealLadder();
    const fake = real.fake;
    fake.store.getState().watchLibrary();
    await settle();
    await fake.store.getState().acceptOffer();
    fake.store.getState().setBpm(TYPED_BPM);
    fake.store.getState().unlock();
    await settle();
    expect(await fake.store.getState().acceptOffer()).toMatchObject({
      locked: true,
    });
    expect(real.tempos.getState()).toMatchObject({
      bpm: LIBRARY_ROW.bpm,
      source: BPM_SOURCE.library,
    });
  });
});
