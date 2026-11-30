import { KB_RESULT } from '@kitbag/core-native';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { at } from '../stemPlayer/store.test-helper.ts';
import { songWithCountIn, type Song } from './countIn.test-helper.ts';

const REFUSED = KB_RESULT.KB_ERROR_DEVICE_START_FAILED;
const MID_SONG = at(1.2);

function cardPlaying({ commands }: Song): boolean | undefined {
  return commands.songTransportShow.mock.calls.at(-1)?.[0].playing;
}

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('a song the engine cannot start', () => {
  it('plays nothing more once the engine refuses the count', async () => {
    const song = await songWithCountIn();
    song.commands.songCountIn.mockResolvedValueOnce(REFUSED);
    song.store.getState().togglePlay();
    await vi.runAllTimersAsync();
    expect(song.commands.mixerPlay).not.toHaveBeenCalled();
    expect(song.store.getState().countEndFrame).toBeNull();
    expect(cardPlaying(song)).toBe(false);
    expect(song.store.getState().startFailedAt).not.toBeNull();
  });

  it('counts in again on Try again after a refused count', async () => {
    const song = await songWithCountIn();
    song.commands.songCountIn.mockResolvedValueOnce(REFUSED);
    song.store.getState().togglePlay();
    await vi.runAllTimersAsync();
    song.commands.songCountIn.mockClear();
    song.store.getState().retryStart();
    expect(song.store.getState().startFailedAt).toBeNull();
    expect(song.commands.songCountIn).toHaveBeenCalledOnce();
    expect(song.commands.mixerPlay).not.toHaveBeenCalled();
  });

  it('resumes with no count on Try again after a refused resume', async () => {
    const song = await songWithCountIn();
    song.engine.position = MID_SONG;
    song.commands.mixerPlay.mockResolvedValueOnce(REFUSED);
    song.store.getState().togglePlay();
    await vi.runAllTimersAsync();
    song.store.getState().retryStart();
    expect(song.commands.songCountIn).not.toHaveBeenCalled();
    expect(song.commands.mixerPlay).toHaveBeenCalledTimes(2);
  });

  it('records nothing for a card Play the engine refuses', async () => {
    const song = await songWithCountIn();
    song.commands.songCountIn.mockResolvedValueOnce(REFUSED);
    song.requestFromNotification({ action: 'play', frame: null });
    await vi.runAllTimersAsync();
    expect(song.commands.songCountIn).toHaveBeenCalledOnce();
    expect(cardPlaying(song)).toBe(false);
    expect(song.store.getState().startFailedAt).toBeNull();
  });

  it('puts the card back to paused when a resume is refused', async () => {
    const song = await songWithCountIn();
    song.engine.position = MID_SONG;
    song.commands.mixerPlay.mockResolvedValueOnce(REFUSED);
    song.store.getState().togglePlay();
    expect(cardPlaying(song)).toBe(true);
    await vi.runAllTimersAsync();
    expect(cardPlaying(song)).toBe(false);
    expect(song.store.getState().startFailedAt).not.toBeNull();
  });
});
