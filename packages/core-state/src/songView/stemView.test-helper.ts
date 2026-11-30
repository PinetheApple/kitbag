import type { StemSetRecord } from '@kitbag/core-db';
import { expect, vi } from 'vitest';

import { createMixerClaim } from '../stemPlayer/mixerClaim.ts';
import { createStemPlayerStore } from '../stemPlayer/store.ts';
import {
  BARS,
  fakeRuntime,
  record,
  SAVE_MS,
  SEEK_MS,
  SONG_DETAILS,
  stem,
} from '../stemPlayer/store.test-helper.ts';
import { createStemViewStore } from './stemView.ts';
import type { ViewLibrary } from './viewedPlay.ts';

export const PLAYING = 7;
export const OTHER = 9;

export function twoStemSongs() {
  const other = record([stem(3), stem(4, { role: 'drums' })], {
    ...SONG_DETAILS,
    id: OTHER,
    title: 'Other',
  });
  const fake = fakeRuntime(other);
  const readStemSet = vi.fn((id: number) =>
    id === OTHER
      ? fake.records.readStemSet()
      : Promise.resolve<StemSetRecord | undefined>(record([stem(1), stem(2)])),
  );
  const runtime = {
    ...fake.runtime,
    records: { ...fake.records, readStemSet },
  };
  fake.commands.mixerStop.mockImplementation(() => {
    fake.engine.playing = false;
  });
  return { ...fake, runtime, readStemSet };
}

export type Songs = ReturnType<typeof twoStemSongs>;

export async function playing(songs: Songs, library: ViewLibrary) {
  const player = createStemPlayerStore(() => songs.runtime, {
    mixSaveDelayMs: SAVE_MS,
    scrubSeekDelayMs: SEEK_MS,
    mixerClaim: createMixerClaim(),
  });
  const hold = player.getState().acquireSong(PLAYING, BARS);
  await vi.waitFor(() => {
    expect(player.getState().status).toBe('ready');
  });
  player.getState().togglePlay();
  songs.engine.playing = true;
  hold.release();
  const view = createStemViewStore({
    runtimeOf: () => songs.runtime,
    player: () => player.getState(),
    library: () => library,
    mixSaveDelayMs: SAVE_MS,
  });
  vi.clearAllMocks();
  return { player, view };
}
