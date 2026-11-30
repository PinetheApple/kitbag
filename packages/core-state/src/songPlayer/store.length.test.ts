import {
  GRID_METER,
  TEMPO_MODE,
  TEMPO_SOURCE,
  type LibraryRow,
  type SongRecord,
} from '@kitbag/core-db';
import { describe, expect, it, vi } from 'vitest';
import { createStore } from 'zustand/vanilla';

import { songRow } from '../storage/fixtures.test-helper.ts';
import { RATE } from '../stemPlayer/store.test-helper.ts';
import { SECONDS_PER_MINUTE } from '../text.ts';
import {
  BARS,
  fakeSongRuntime,
  settle,
  SONG_ID,
  songRecord,
  songStore,
} from './store.test-helper.ts';
import { STORED_LENGTH_TOLERANCE_SEC } from './songLength.ts';

const STORED_SEC = 56;
const DECODED_SEC = 287;
const DECODED_SHORT_OF_STORED_SEC = 41;
const GRID_BPM = 120;
const BEAT_SEC = SECONDS_PER_MINUTE / GRID_BPM;
const MANUAL_SONG = songRecord({
  durationSec: STORED_SEC,
  manualTempo: { bpm: GRID_BPM, anchor: 0, beatsPerBar: GRID_METER.quadruple },
});
const CONSTANT_SONG = songRecord({
  durationSec: STORED_SEC,
  tempo: {
    mode: TEMPO_MODE.follow,
    bpm: GRID_BPM,
    anchor: 0,
    beatsPerBar: GRID_METER.quadruple,
    source: TEMPO_SOURCE.analysed,
  },
  chosenTempoMode: TEMPO_MODE.constant,
});

async function opened(storedSec: number, decodedFrames: number) {
  const fake = fakeSongRuntime(songRecord({ durationSec: storedSec }));
  fake.commands.mixerTrackFrames.mockResolvedValue(decodedFrames);
  const store = songStore(fake);
  await store.getState().open(SONG_ID, BARS).loaded;
  return fake;
}

describe('the stored song length', () => {
  it('is corrected to the decoded length when they differ', async () => {
    const { library } = await opened(STORED_SEC, DECODED_SEC * RATE);
    expect(library.correctDuration).toHaveBeenCalledExactlyOnceWith(
      SONG_ID,
      DECODED_SEC,
    );
  });

  it('is not written again when the open song is reopened', async () => {
    const fake = fakeSongRuntime(songRecord({ durationSec: STORED_SEC }));
    fake.commands.mixerTrackFrames.mockResolvedValue(DECODED_SEC * RATE);
    const store = songStore(fake);
    await store.getState().open(SONG_ID, BARS).loaded;
    await store.getState().open(SONG_ID, BARS).loaded;
    expect(fake.library.correctDuration).toHaveBeenCalledOnce();
    expect(fake.commands.mixerTrackFrames).toHaveBeenCalledOnce();
  });

  it('is left alone when it is within tolerance of the decoded length', async () => {
    const nearSec = DECODED_SEC + STORED_LENGTH_TOLERANCE_SEC / 2;
    const { library } = await opened(nearSec, DECODED_SEC * RATE);
    expect(library.correctDuration).not.toHaveBeenCalled();
  });

  it('is left alone when the mixer reads no length', async () => {
    const { library } = await opened(STORED_SEC, 0);
    expect(library.correctDuration).not.toHaveBeenCalled();
  });

  it('is left alone when the song closes before the length read lands', async () => {
    const fake = fakeSongRuntime(songRecord({ durationSec: STORED_SEC }));
    let finish: (frames: number) => void = () => undefined;
    fake.commands.mixerTrackFrames.mockImplementationOnce(
      () =>
        new Promise<number>((resolve) => {
          finish = resolve;
        }),
    );
    const store = songStore(fake);
    const { loaded } = store.getState().open(SONG_ID, BARS);
    await vi.waitFor(() => {
      expect(fake.commands.mixerTrackFrames).toHaveBeenCalled();
    });
    store.getState().close();
    finish(DECODED_SEC * RATE);
    await loaded;
    expect(fake.library.correctDuration).not.toHaveBeenCalled();
  });
});

async function clicking(song: SongRecord, decodedSec: number) {
  const fake = fakeSongRuntime(song);
  fake.commands.mixerTrackFrames.mockResolvedValue(decodedSec * RATE);
  const library = createStore(() => ({
    rows: [songRow({ id: SONG_ID })] as readonly LibraryRow[],
    ready: true,
    failed: false,
  }));
  const player = songStore(fake, undefined, library);
  await player.getState().open(SONG_ID, BARS).loaded;
  await player.getState().toggleClick();
  return { ...fake, library, player };
}

function lastGridBeat({ commands }: Awaited<ReturnType<typeof clicking>>) {
  const grid = commands.setGrid.mock.lastCall?.[0] ?? [];
  return grid[grid.length - 1] ?? Number.NaN;
}

describe.each([
  ['a manual tempo stored short', MANUAL_SONG, DECODED_SEC],
  ['a constant analysed tempo stored short', CONSTANT_SONG, DECODED_SEC],
  ['a manual tempo stored long', MANUAL_SONG, DECODED_SHORT_OF_STORED_SEC],
])('the click grid of a song with %s', (_, song, decodedSec) => {
  it('runs to the decoded length, not the stored one', async () => {
    const opened = await clicking(song, decodedSec);
    expect(lastGridBeat(opened)).toBeGreaterThan(decodedSec - BEAT_SEC);
    expect(lastGridBeat(opened)).toBeLessThanOrEqual(decodedSec);
  });

  it('keeps the decoded length when the library rereads the stored one', async () => {
    const opened = await clicking(song, decodedSec);
    opened.library.setState({ rows: [songRow({ id: SONG_ID })] });
    await vi.waitFor(() => {
      expect(opened.records.readSong).toHaveBeenCalledTimes(2);
    });
    await settle();
    expect(lastGridBeat(opened)).toBeGreaterThan(decodedSec - BEAT_SEC);
    expect(lastGridBeat(opened)).toBeLessThanOrEqual(decodedSec);
  });
});
