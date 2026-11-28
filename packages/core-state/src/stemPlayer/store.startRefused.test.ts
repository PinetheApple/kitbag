import { KB_COUNT_IN_OFF, KB_RESULT } from '@kitbag/core-native';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { countingSong } from './store.test-helper.ts';

const REFUSED = KB_RESULT.KB_ERROR_DEVICE_START_FAILED;

type Song = Awaited<ReturnType<typeof countingSong>>;

function cardPlaying({ commands }: Song): boolean | undefined {
  return commands.songTransportShow.mock.calls.at(-1)?.[0].playing;
}

function lastCall(mock: { mock: { invocationCallOrder: number[] } }): number {
  return mock.mock.invocationCallOrder.at(-1) ?? 0;
}

async function refusedCount(): Promise<Song> {
  const song = await countingSong();
  song.commands.songCountIn.mockResolvedValueOnce(REFUSED);
  song.store.getState().togglePlay();
  await vi.runAllTimersAsync();
  return song;
}

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('a stem song the engine cannot start', () => {
  it('puts the card back to paused and records the refusal', async () => {
    const song = await countingSong();
    song.countInBars.mockReturnValue(KB_COUNT_IN_OFF);
    song.commands.mixerPlay.mockResolvedValueOnce(REFUSED);
    song.store.getState().togglePlay();
    expect(cardPlaying(song)).toBe(true);
    await vi.runAllTimersAsync();
    expect(cardPlaying(song)).toBe(false);
    expect(song.store.getState().startFailedAt).not.toBeNull();
  });

  it('plays nothing more once the engine refuses the count', async () => {
    const song = await refusedCount();
    expect(song.commands.mixerPlay).not.toHaveBeenCalled();
    expect(song.store.getState().countEndFrame).toBeNull();
    expect(cardPlaying(song)).toBe(false);
    expect(song.store.getState().startFailedAt).not.toBeNull();
  });

  it('starts the click again before the next uncounted play', async () => {
    const song = await refusedCount();
    song.countInBars.mockReturnValue(KB_COUNT_IN_OFF);
    song.commands.metronomeStart.mockClear();
    song.store.getState().togglePlay();
    expect(song.commands.metronomeStart).toHaveBeenCalledOnce();
    expect(lastCall(song.commands.metronomeStart)).toBeLessThan(
      lastCall(song.commands.mixerPlay),
    );
  });

  it.each([
    [REFUSED, false],
    [KB_RESULT.KB_OK, true],
  ])(
    'after a click start answered %i, shows the click on: %s',
    async (result, on) => {
      const song = await countingSong({ click: false });
      song.commands.metronomeStart.mockResolvedValueOnce(result);
      await song.store.getState().toggleClick();
      await vi.runAllTimersAsync();
      expect(song.store.getState().click).toBe(on);
    },
  );

  it('keeps a newer click that started when an older click start is refused', async () => {
    const song = await countingSong({ click: false });
    let refuse: (result: number) => void = () => undefined;
    song.commands.metronomeStart.mockReturnValueOnce(
      new Promise<number>((resolve) => {
        refuse = resolve;
      }),
    );
    await song.store.getState().toggleClick();
    await song.store.getState().toggleClick();
    await song.store.getState().toggleClick();
    refuse(REFUSED);
    await vi.runAllTimersAsync();
    expect(song.store.getState().click).toBe(true);
  });

  it('records nothing when the song was paused before the refusal came back', async () => {
    const song = await countingSong();
    song.countInBars.mockReturnValue(KB_COUNT_IN_OFF);
    let refuse: (result: number) => void = () => undefined;
    song.commands.mixerPlay.mockReturnValueOnce(
      new Promise<number>((resolve) => {
        refuse = resolve;
      }),
    );
    song.store.getState().togglePlay();
    song.engine.playing = true;
    song.store.getState().togglePlay();
    song.engine.playing = false;
    const shown = song.commands.songTransportShow.mock.calls.length;
    refuse(REFUSED);
    await vi.runAllTimersAsync();
    expect(song.store.getState().startFailedAt).toBeNull();
    expect(song.commands.songTransportShow).toHaveBeenCalledTimes(shown);
  });

  it('records nothing when the engine starts', async () => {
    const song = await countingSong();
    song.countInBars.mockReturnValue(KB_COUNT_IN_OFF);
    song.store.getState().togglePlay();
    await vi.runAllTimersAsync();
    expect(cardPlaying(song)).toBe(true);
    expect(song.store.getState().startFailedAt).toBeNull();
  });
});
