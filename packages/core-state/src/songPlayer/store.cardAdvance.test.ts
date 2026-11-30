import { KB_RESULT } from '@kitbag/core-native';
import { describe, expect, it } from 'vitest';

import { START, type StartMode } from '../stemPlayer/songEnd.ts';
import {
  BARS,
  fakeSongRuntime,
  settle,
  SONG_ID,
  songStore,
} from './store.test-helper.ts';

async function refusedTakeOver(start: StartMode) {
  const fake = fakeSongRuntime();
  fake.commands.mixerPlay.mockResolvedValue(
    KB_RESULT.KB_ERROR_DEVICE_START_FAILED,
  );
  fake.commands.songCountIn.mockResolvedValue(
    KB_RESULT.KB_ERROR_DEVICE_START_FAILED,
  );
  const player = songStore(fake);
  await player.getState().takeOver(SONG_ID, BARS, undefined, start);
  await settle();
  return player.getState().startFailedAt;
}

describe('a song the card moved to that the engine cannot start', () => {
  it('records nothing for a card Next or Previous', async () => {
    expect(await refusedTakeOver(START.fromCard)).toBeNull();
  });

  it('records the refusal for a start made in the app', async () => {
    expect(await refusedTakeOver(START.playing)).not.toBeNull();
  });
});
