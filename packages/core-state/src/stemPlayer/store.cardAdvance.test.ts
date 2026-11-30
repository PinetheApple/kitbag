import { KB_RESULT } from '@kitbag/core-native';
import { describe, expect, it } from 'vitest';

import { START, type StartMode } from './songEnd.ts';
import { BARS, opened, SONG_FRAMES, stem } from './store.test-helper.ts';

const SET_ID = 7;
const NEXT_SET_ID = 9;

async function refusedAdvance(start: StartMode) {
  const song = await opened([stem(1)]);
  song.store.getState().acquireSong(SET_ID, BARS);
  song.endSong(SONG_FRAMES);
  song.commands.mixerPlay.mockResolvedValue(
    KB_RESULT.KB_ERROR_DEVICE_START_FAILED,
  );
  song.commands.songCountIn.mockResolvedValue(
    KB_RESULT.KB_ERROR_DEVICE_START_FAILED,
  );
  await song.store.getState().advanceTo(NEXT_SET_ID, start);
  await new Promise((resolve) => setTimeout(resolve, 0));
  return song.store.getState().startFailedAt;
}

describe('a stem song the card moved to that the engine cannot start', () => {
  it('records nothing for a card Next or Previous', async () => {
    expect(await refusedAdvance(START.fromCard)).toBeNull();
  });

  it('records the refusal for a start made in the app', async () => {
    expect(await refusedAdvance(START.playing)).not.toBeNull();
  });
});
