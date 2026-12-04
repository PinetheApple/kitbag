import {
  KB_DEFAULT_COUNT_IN_SOUND,
  KB_DEFAULT_SOUNDS,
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

import { createMetronomeStore, DEFAULT_BPM } from '../metronome/store.ts';
import { fakeMetronomeCommands } from '../songPlayer/store.test-helper.ts';
import { createMixerClick } from './mixerClick.ts';
import type { StemPlayerOptions } from './store.ts';
import { countingSong, ONE_BAR, opened, stem } from './store.test-helper.ts';

const SIXTEENTHS = 4;
const EIGHTHS = 2;
const STANDALONE_SOUNDS = { normal: 1, accent: 2 } as const;
const MUTE = { enabled: true, playBars: 2, muteBars: 1 };
const STANDALONE_COUNT_IN = {
  bars: ONE_BAR,
  distinct: true,
  sound: 3,
} as const;
const EDITED_COUNT_IN = { bars: 2, distinct: true, sound: 5 } as const;

const order = (mock: Mock) => mock.mock.invocationCallOrder[0] ?? 0;

function standaloneBesideStems() {
  const mixerClick = createMixerClick();
  const commands = fakeMetronomeCommands();
  const store = createMetronomeStore(
    commands,
    () => 0,
    () => DEFAULT_BPM,
    Date.now,
    mixerClick,
  );
  const metronome = store.getState();
  metronome.setSubdivision(SIXTEENTHS);
  metronome.setSounds(STANDALONE_SOUNDS.normal, STANDALONE_SOUNDS.accent);
  metronome.setBarMute(MUTE);
  metronome.setCountIn(STANDALONE_COUNT_IN);
  const options: StemPlayerOptions = {
    mixerClick,
    owePattern: () => {
      store.getState().owePattern();
    },
  };
  return { store, commands, options };
}

async function stemSongBeside() {
  const standalone = standaloneBesideStems();
  const song = await opened([stem(1)], {}, undefined, standalone.options);
  return { ...song, standalone };
}

async function countingBeside() {
  const standalone = standaloneBesideStems();
  const song = await countingSong({
    click: false,
    options: standalone.options,
  });
  song.store.getState().togglePlay();
  await vi.runAllTimersAsync();
  return { ...song, standalone };
}

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

describe("a stem song's click beside a Metronome set to sixteenths, bar mute and its own sounds", () => {
  it('plays quarters with the default sounds and no bar mute', async () => {
    const { commands, store } = await stemSongBeside();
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
    const { store, standalone } = await stemSongBeside();
    await store.getState().toggleClick();
    await store.getState().toggleClick();
    vi.clearAllMocks();
    standalone.store.getState().start();
    const { commands } = standalone;
    expect(commands.setSubdivision).toHaveBeenCalledWith(SIXTEENTHS);
    expect(commands.setSounds).toHaveBeenCalledWith(
      STANDALONE_SOUNDS.normal,
      STANDALONE_SOUNDS.accent,
    );
    expect(commands.setBarMute).toHaveBeenCalledWith(
      MUTE.enabled,
      MUTE.playBars,
      MUTE.muteBars,
    );
    expect(order(commands.setSubdivision)).toBeLessThan(
      order(commands.metronomeStart),
    );
  });

  it('holds a Metronome count-in edit until the next standalone start', async () => {
    const { store, standalone } = await stemSongBeside();
    await store.getState().toggleClick();
    vi.clearAllMocks();
    standalone.store.getState().setCountIn(EDITED_COUNT_IN);
    expect(standalone.commands.setCountIn).not.toHaveBeenCalled();
    await store.getState().toggleClick();
    expect(standalone.commands.setCountIn).not.toHaveBeenCalled();
    standalone.store.getState().start();
    expect(standalone.commands.setCountIn).toHaveBeenCalledWith(
      EDITED_COUNT_IN.bars,
      EDITED_COUNT_IN.distinct,
      EDITED_COUNT_IN.sound,
    );
  });

  it('sends the whole Metronome pattern on its first edit after the click ends', async () => {
    const { store, standalone } = await stemSongBeside();
    await store.getState().toggleClick();
    await store.getState().toggleClick();
    vi.clearAllMocks();
    standalone.store.getState().setSubdivision(EIGHTHS);
    const { commands } = standalone;
    expect(commands.setSubdivision).toHaveBeenCalledWith(EIGHTHS);
    expect(commands.setSounds).toHaveBeenCalledWith(
      STANDALONE_SOUNDS.normal,
      STANDALONE_SOUNDS.accent,
    );
    expect(commands.setBarMute).toHaveBeenCalledWith(
      MUTE.enabled,
      MUTE.playBars,
      MUTE.muteBars,
    );
    expect(commands.setCountIn).toHaveBeenCalledWith(
      STANDALONE_COUNT_IN.bars,
      STANDALONE_COUNT_IN.distinct,
      STANDALONE_COUNT_IN.sound,
    );
  });
});

describe("a stem song's count-in with the click off", () => {
  it('counts in its own voice, set before the count is scheduled', async () => {
    const { commands } = await countingBeside();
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
    const { standalone } = await countingBeside();
    vi.clearAllMocks();
    standalone.store.getState().start();
    expect(standalone.commands.setCountIn).toHaveBeenCalledWith(
      STANDALONE_COUNT_IN.bars,
      STANDALONE_COUNT_IN.distinct,
      STANDALONE_COUNT_IN.sound,
    );
    expect(standalone.commands.setSounds).toHaveBeenCalledWith(
      STANDALONE_SOUNDS.normal,
      STANDALONE_SOUNDS.accent,
    );
  });
});
