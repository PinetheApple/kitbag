import { describe, expect, it, vi } from 'vitest';

import type { AutoAdvanceDeps } from '../playOrder/autoAdvance.ts';
import { startAutoAdvance } from '../playOrder/autoAdvance.ts';
import {
  NO_BACK,
  restingPlayer,
} from '../playOrder/autoAdvance.test-helper.ts';
import { ADVANCE, type Advance } from '../playOrder/order.ts';
import type { SkipResult, Undo } from '../playOrder/store.ts';
import { ADVANCE_OUTCOME, START } from './songEnd.ts';
import {
  at,
  BARS,
  opened,
  record,
  SONG_DETAILS,
  SONG_FRAMES,
  stem,
  TWO_FOUR,
} from './store.test-helper.ts';

const NEXT_SET_ID = 8;
const PAUSE = { action: 'pause', frame: null } as const;
const KEPT: Undo = () => Promise.resolve();
const NEXT = { action: 'next', frame: null } as const;
const NEXT_STEP: SkipResult = {
  advance: { kind: ADVANCE.stems, stemSetId: NEXT_SET_ID, setlistItemId: null },
  skipped: null,
};
const nextSong = record([stem(2)], {
  id: NEXT_SET_ID,
  title: 'Next',
  ...SONG_DETAILS,
  bars: TWO_FOUR,
});

async function advancing() {
  const song = await opened([stem(1)]);
  song.store.getState().acquireSong(7, BARS);
  await vi.waitFor(() => {
    expect(song.store.getState().status).toBe('ready');
  });
  song.store.getState().togglePlay();
  song.countInBars.mockReturnValue(1);
  song.endSong(SONG_FRAMES);
  vi.clearAllMocks();
  song.records.readStemSet.mockResolvedValueOnce(nextSong);
  const outcome = song.store.getState().advanceTo(NEXT_SET_ID);
  return { ...song, outcome };
}

describe('a card Stop while the next song opens', () => {
  it('opens the next song without starting it or its count-in', async () => {
    const song = await advancing();
    song.stopSongFromNotification();
    expect(await song.outcome).toBe(ADVANCE_OUTCOME.stopped);
    expect(song.store.getState()).toMatchObject({
      status: 'ready',
      setId: NEXT_SET_ID,
      countEndFrame: null,
    });
    expect(song.commands.mixerPlay).not.toHaveBeenCalled();
    expect(song.commands.songCountIn).not.toHaveBeenCalled();
  });

  it('leaves the card to the engine, neither showing nor hiding it', async () => {
    const song = await advancing();
    song.stopSongFromNotification();
    await song.outcome;
    expect(song.commands.songTransportShow).not.toHaveBeenCalled();
    expect(song.commands.songTransportHide).not.toHaveBeenCalled();
  });

  it('lets the next song play from a press once it has opened', async () => {
    const song = await advancing();
    song.stopSongFromNotification();
    await song.outcome;
    song.store.getState().togglePlay();
    expect(song.commands.songCountIn).toHaveBeenCalledTimes(1);
  });
});

describe('the next song opening without a Stop', () => {
  it('starts as before', async () => {
    const song = await advancing();
    expect(await song.outcome).toBe(ADVANCE_OUTCOME.playing);
    expect(song.commands.songCountIn).toHaveBeenCalledTimes(1);
  });

  it('starts despite a Stop on the song that ended, before the advance', async () => {
    const song = await advancing();
    await song.outcome;
    song.stopSongFromNotification();
    song.endSong(SONG_FRAMES);
    vi.clearAllMocks();
    song.records.readStemSet.mockResolvedValueOnce(nextSong);
    expect(await song.store.getState().advanceTo(NEXT_SET_ID)).toBe(
      ADVANCE_OUTCOME.playing,
    );
  });

  it('starts despite a Pause, which the card sends only during a count', async () => {
    const song = await advancing();
    song.requestFromNotification(PAUSE);
    expect(await song.outcome).toBe(ADVANCE_OUTCOME.playing);
    expect(song.commands.songCountIn).toHaveBeenCalledTimes(1);
  });
});

async function followingPlayOrder() {
  const song = await opened([stem(1)]);
  song.store.getState().acquireSong(7, BARS);
  await vi.waitFor(() => {
    expect(song.store.getState().status).toBe('ready');
  });
  song.store.getState().togglePlay();
  song.engine.playing = true;
  song.engine.position = at(1);
  let peeked: (step: SkipResult) => void = () => undefined;
  const commitNext = vi.fn((_next: Advance, stands: () => boolean) =>
    Promise.resolve(stands() ? KEPT : null),
  );
  const player = song.store.getState();
  const deps: AutoAdvanceDeps = {
    players: {
      stems: {
        onSongEnd: player.onSongEnd,
        onPrevious: player.onPrevious,
        playedSeconds: player.playheadSeconds,
        restart: () => {
          player.seek(0);
        },
        replay: player.togglePlay,
        loopHeld: () => false,
        advanceTo: player.advanceTo,
        takeOver: (id) => player.takeOver(id, 0),
        paused: {
          advanceTo: (id) => player.advanceTo(id, START.paused),
          takeOver: (id) => player.takeOver(id, 0, undefined, START.paused),
        },
        fromCard: {
          advanceTo: (id) => player.advanceTo(id, START.fromCard),
          takeOver: (id) => player.takeOver(id, 0, undefined, START.fromCard),
        },
        handOver: player.handOver,
        stillEnded: player.songStillEnded,
        stopAdvancing: player.stopAdvancing,
        handToMetronome: player.handToMetronome,
      },
      song: restingPlayer(),
    },
    peekNext: () =>
      new Promise((resolve) => {
        peeked = resolve;
      }),
    commitNext,
    placeOf: () => null,
    candidates: () => 1,
    commitOpen: () => Promise.resolve(false),
    arrivals: { setState: vi.fn() } as unknown as AutoAdvanceDeps['arrivals'],
    ...NO_BACK,
  };
  startAutoAdvance(deps);
  const shown = song.commands.songTransportShow.mock.lastCall?.[0].session;
  vi.clearAllMocks();
  song.records.readStemSet.mockResolvedValue(nextSong);
  const peekAnswered = async () => {
    peeked(NEXT_STEP);
    await new Promise((resolve) => setTimeout(resolve, 0));
  };
  const pressNext = () => {
    song.requestFromNotification(NEXT, shown);
  };
  return { ...song, commitNext, peekAnswered, pressNext };
}

describe('a card Stop before the advance opens anything', () => {
  it('after a card Next, ends the advance without committing a step', async () => {
    const song = await followingPlayOrder();
    song.pressNext();
    song.stopSongFromNotification();
    await song.peekAnswered();
    expect(song.commitNext).not.toHaveBeenCalled();
    expect(song.records.readStemSet).not.toHaveBeenCalled();
    expect(song.commands.mixerPlay).not.toHaveBeenCalled();
    expect(song.commands.songCountIn).not.toHaveBeenCalled();
  });

  it('after the song ended, advances to nothing', async () => {
    const song = await followingPlayOrder();
    song.endSong(SONG_FRAMES);
    song.stopSongFromNotification();
    await song.peekAnswered();
    expect(song.commitNext).not.toHaveBeenCalled();
    expect(song.records.readStemSet).not.toHaveBeenCalled();
    expect(song.commands.mixerPlay).not.toHaveBeenCalled();
  });
});

describe('pausing before a deleted stem song is moved off', () => {
  it('pauses a sounding song and says it was sounding', async () => {
    const song = await followingPlayOrder();
    expect(song.store.getState().pauseIfSounding()).toBe(true);
    expect(song.commands.mixerPause).toHaveBeenCalledOnce();
  });

  it('leaves a paused song alone and says it was not sounding', async () => {
    const song = await followingPlayOrder();
    song.engine.playing = false;
    expect(song.store.getState().pauseIfSounding()).toBe(false);
    expect(song.commands.mixerPause).not.toHaveBeenCalled();
  });

  it('cancels a count-in and counts it as sounding', async () => {
    const song = await followingPlayOrder();
    song.store.getState().pauseIfSounding();
    song.engine.playing = false;
    song.countInBars.mockReturnValue(1);
    song.store.getState().togglePlay();
    expect(song.commands.songCountIn).toHaveBeenCalledOnce();
    expect(song.store.getState().pauseIfSounding()).toBe(true);
    expect(song.commands.mixerPlay).not.toHaveBeenCalled();
  });
});

describe('Next that keeps the song paused', () => {
  it('opens the next stem song ready without playing or counting in', async () => {
    const song = await followingPlayOrder();
    song.engine.playing = false;
    song.store.getState().pressNextPaused();
    await song.peekAnswered();
    await vi.waitFor(() => {
      expect(song.store.getState()).toMatchObject({
        status: 'ready',
        setId: NEXT_SET_ID,
      });
    });
    expect(song.commands.mixerPlay).not.toHaveBeenCalled();
    expect(song.commands.songCountIn).not.toHaveBeenCalled();
  });
});
