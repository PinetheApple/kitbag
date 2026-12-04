import {
  KB_DEFAULT_COUNT_IN_SOUND,
  KB_DEFAULT_SOUNDS,
  KB_RESULT,
  KB_SUBDIVISION_BOUNDS,
} from '@kitbag/core-native';
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
  type Mock,
} from 'vitest';

import type { MetronomeCommands } from '../metronome/commands.ts';
import { configureMetronomeRuntime } from '../metronome/runtime.ts';
import { DEFAULT_BPM, metronomeStore } from '../metronome/store.ts';
import { countingSong, ONE_BAR, opened, stem } from './store.test-helper.ts';

const SIXTEENTHS = 4;
const STANDALONE_SOUNDS = { normal: 1, accent: 2 } as const;
const MUTE = { enabled: true, playBars: 2, muteBars: 1 };
const STANDALONE_COUNT_IN = {
  bars: ONE_BAR,
  distinct: true,
  sound: 3,
} as const;

const standalone = new Proxy(
  {
    metronomeStart: vi.fn(() => Promise.resolve<number>(KB_RESULT.KB_OK)),
  },
  {
    get: (target: Record<string, unknown>, key: string) =>
      (target[key] ??= vi.fn()),
  },
) as unknown as { [K in keyof MetronomeCommands]: Mock<MetronomeCommands[K]> };

configureMetronomeRuntime({
  commands: standalone,
  nowFrame: () => 0,
  engineBpm: () => DEFAULT_BPM,
});

const order = (mock: Mock) => mock.mock.invocationCallOrder[0] ?? 0;

beforeEach(() => {
  vi.useFakeTimers();
  const metronome = metronomeStore.getState();
  metronome.setSubdivision(SIXTEENTHS);
  metronome.setSounds(STANDALONE_SOUNDS.normal, STANDALONE_SOUNDS.accent);
  metronome.setBarMute(MUTE);
  metronome.setCountIn(STANDALONE_COUNT_IN);
});

afterEach(() => {
  metronomeStore.getState().stop();
  vi.useRealTimers();
});

describe("a stem song's click beside a Metronome set to sixteenths, bar mute and its own sounds", () => {
  it('plays quarters with the default sounds and no bar mute', async () => {
    const { commands, store } = await opened([stem(1)]);
    vi.clearAllMocks();
    await store.getState().toggleClick();
    expect(commands.setSubdivision).toHaveBeenLastCalledWith(
      KB_SUBDIVISION_BOUNDS.min,
    );
    expect(commands.setSounds).toHaveBeenLastCalledWith(
      KB_DEFAULT_SOUNDS.normal,
      KB_DEFAULT_SOUNDS.accent,
    );
    expect(commands.setBarMute.mock.lastCall?.[0]).toBe(false);
    const following = order(commands.metronomeFollowMixer);
    const started = order(commands.metronomeStart);
    for (const sent of [
      commands.setSubdivision,
      commands.setSounds,
      commands.setBarMute,
    ]) {
      expect(order(sent)).toBeGreaterThan(following);
      expect(order(sent)).toBeLessThan(started);
    }
  });

  it('gives the Metronome its own pattern back on its next start', async () => {
    const { store } = await opened([stem(1)]);
    await store.getState().toggleClick();
    await store.getState().toggleClick();
    vi.clearAllMocks();
    metronomeStore.getState().start();
    expect(standalone.setSubdivision).toHaveBeenCalledWith(SIXTEENTHS);
    expect(standalone.setSounds).toHaveBeenCalledWith(
      STANDALONE_SOUNDS.normal,
      STANDALONE_SOUNDS.accent,
    );
    expect(standalone.setBarMute).toHaveBeenCalledWith(
      MUTE.enabled,
      MUTE.playBars,
      MUTE.muteBars,
    );
    expect(order(standalone.setSubdivision)).toBeLessThan(
      order(standalone.metronomeStart),
    );
  });
});

describe("a stem song's count-in with the click off", () => {
  it('counts in its own voice, set before the count is scheduled', async () => {
    const song = await countingSong({ click: false });
    song.store.getState().togglePlay();
    await vi.runAllTimersAsync();
    const { commands } = song;
    expect(commands.setCountIn).toHaveBeenLastCalledWith(
      ONE_BAR,
      false,
      KB_DEFAULT_COUNT_IN_SOUND,
    );
    expect(commands.setSounds).toHaveBeenLastCalledWith(
      KB_DEFAULT_SOUNDS.normal,
      KB_DEFAULT_SOUNDS.accent,
    );
    const counted = order(commands.songCountIn);
    expect(order(commands.setCountIn)).toBeLessThan(counted);
    expect(order(commands.setSounds)).toBeLessThan(counted);
  });

  it('gives the Metronome its own count-in back on its next start', async () => {
    const song = await countingSong({ click: false });
    song.store.getState().togglePlay();
    await vi.runAllTimersAsync();
    vi.clearAllMocks();
    metronomeStore.getState().start();
    expect(standalone.setCountIn).toHaveBeenCalledWith(
      STANDALONE_COUNT_IN.bars,
      STANDALONE_COUNT_IN.distinct,
      STANDALONE_COUNT_IN.sound,
    );
    expect(standalone.setSounds).toHaveBeenCalledWith(
      STANDALONE_SOUNDS.normal,
      STANDALONE_SOUNDS.accent,
    );
  });
});
