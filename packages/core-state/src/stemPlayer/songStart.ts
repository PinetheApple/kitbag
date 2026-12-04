import {
  countPending,
  KB_DEFAULT_COUNT_IN_SOUND,
  KB_MIXER_UNITY_RATE,
  KB_RESULT,
} from '@kitbag/core-native';

import {
  clearStartFailed,
  onStartRefused,
  START_ORIGIN,
  type StartOrigin,
} from '../startOutcome.ts';
import { barMeter } from './barMeter.ts';
import { countedStart, type CountedStart } from './countedStart.ts';
import type { MixerRuntime, StemPlayerRuntime } from './runtime.ts';
import { songStarting } from './songStarting.ts';
import type { StemPlayerState } from './store.ts';

export type SongStartSlice = Pick<
  StemPlayerState,
  | 'click'
  | 'beats'
  | 'downbeatIndices'
  | 'engineRate'
  | 'countEndFrame'
  | 'startFailedAt'
>;

export type SongStartRuntime = MixerRuntime &
  Pick<StemPlayerRuntime, 'countInBars'>;

export interface SongStartOptions {
  readonly set: (
    change: Partial<
      Pick<
        StemPlayerState,
        'countEndFrame' | 'countBeatsPerBar' | 'startFailedAt'
      >
    >,
  ) => void;
  readonly get: () => SongStartSlice;
  readonly runtimeOf: () => SongStartRuntime;
  readonly session: () => number;
  readonly releaseClick: () => boolean;
  readonly startFailed: (origin: StartOrigin) => void;
}

export interface SongStart {
  readonly play: (headFrame: number, origin?: StartOrigin) => void;
  readonly playWithoutCount: (origin?: StartOrigin) => void;
  readonly supersede: () => void;
  readonly cancel: () => boolean;
  readonly stop: () => boolean;
  readonly songStopped: () => void;
  readonly counting: () => boolean;
  readonly afterSeek: (frame: number) => void;
  readonly rateSet: (rate: number) => void;
  readonly gridReplaced: () => void;
  readonly recountWithClickOff: () => boolean;
  readonly recountWithClickOn: () => boolean;
  readonly endCountNow: () => void;
}

interface PlannedCount extends CountedStart {
  readonly bars: number;
}

interface PendingCount extends PlannedCount {
  readonly headFrame: number;
}

interface SessionRate {
  readonly session: number;
  readonly rate: number;
}

export function songStart({
  set,
  get,
  runtimeOf,
  session,
  releaseClick,
  startFailed,
}: SongStartOptions): SongStart {
  let generation = 0;
  let pending: PendingCount | null = null;
  // A refused start also undid the click's start, which only a count or a rearm restores.
  let clickOwedIn: number | null = null;
  let pressedFrom: StartOrigin = START_ORIGIN.app;
  let known: SessionRate = { session: session(), rate: KB_MIXER_UNITY_RATE };
  const playbackRate = () =>
    known.session === session() ? known.rate : KB_MIXER_UNITY_RATE;

  const plan = (headFrame: number): PlannedCount | null => {
    const song = get();
    const { beats, downbeatIndices, engineRate } = song;
    const runtime = runtimeOf();
    if (runtime.sharedMetronome.active()) return null;
    const bars = runtime.countInBars();
    const counted = countedStart({
      headFrame,
      nowFrame: runtime.engine.nowFrame(),
      engineRate,
      playbackRate: playbackRate(),
      bars,
      beats,
      downbeatIndices,
      unmarkedBeatsPerBar: barMeter(song),
    });
    return counted === null ? null : { ...counted, bars };
  };

  const counting = () =>
    countPending(get().countEndFrame, runtimeOf().engine.nowFrame());

  const claim = () => {
    const mine = ++generation;
    const opened = session();
    return () => mine === generation && opened === session();
  };

  const forget = () => {
    generation++;
    pending = null;
    if (get().countEndFrame !== null) set({ countEndFrame: null });
  };

  const rearmClick = () => {
    clickOwedIn = null;
    const { commands, engine } = runtimeOf();
    if (get().click) void commands.metronomeStart(engine.nowFrame());
  };

  const failed = () => {
    clickOwedIn = session();
    startFailed(pressedFrom);
  };

  const playMixer = () => {
    const current = claim();
    if (clickOwedIn === session()) rearmClick();
    onStartRefused(runtimeOf().commands.mixerPlay(), () => {
      if (current()) failed();
    });
  };

  const settleClick = () => {
    if (get().click) rearmClick();
    else runtimeOf().commands.metronomeStop();
  };

  const startNow = () => {
    forget();
    settleClick();
    playMixer();
  };

  const countIn = (counted: PendingCount, startClick: boolean) => {
    const current = claim();
    pending = counted;
    clickOwedIn = null;
    const { commands } = runtimeOf();
    commands.setCountIn(counted.bars, false, KB_DEFAULT_COUNT_IN_SOUND);
    set({
      countEndFrame: counted.endFrame,
      countBeatsPerBar: counted.beatsPerBar,
    });
    void commands
      .songCountIn(
        counted.endFrame,
        counted.beatFrames,
        counted.beatsPerBar,
        startClick,
      )
      .catch(() => KB_RESULT.KB_ERROR_INTERNAL)
      .then((result) => {
        if (result === KB_RESULT.KB_OK) return;
        if (!current()) return;
        if (result !== KB_RESULT.KB_ERROR_DEVICE_START_FAILED) {
          startNow();
          return;
        }
        forget();
        failed();
      });
  };

  const pressed = (origin: StartOrigin) => {
    pressedFrom = origin;
    clearStartFailed(set, get);
  };

  const begin = (headFrame: number) => {
    songStarting();
    const { commands } = runtimeOf();
    const counted = plan(headFrame);
    if (counted === null) {
      playMixer();
      return;
    }
    commands.mixerSeek(counted.startFrame);
    countIn({ ...counted, headFrame }, get().click);
  };

  const play = (headFrame: number, origin: StartOrigin = START_ORIGIN.app) => {
    pressed(origin);
    begin(headFrame);
  };

  const cancel = () => {
    if (!counting()) return false;
    forget();
    runtimeOf().commands.songPause();
    rearmClick();
    return true;
  };

  const stop = () => {
    if (!counting()) return false;
    forget();
    runtimeOf().commands.songStop();
    releaseClick();
    return true;
  };

  const songStopped = () => {
    const counted = counting();
    if (counted) forget();
    const clicked = releaseClick();
    if (counted || clicked) runtimeOf().commands.metronomeStop();
  };

  const recount = (frame: number) => {
    if (cancel()) begin(frame);
  };

  const recountWith = (startClick: boolean) => {
    if (pending === null || !counting()) return false;
    countIn(pending, startClick);
    return true;
  };

  return {
    play,
    playWithoutCount: (origin = START_ORIGIN.app) => {
      pressed(origin);
      playMixer();
    },
    supersede: () => {
      generation++;
    },
    cancel,
    stop,
    songStopped,
    counting,
    afterSeek: recount,
    rateSet: (rate) => {
      const changed = rate !== playbackRate();
      known = { session: session(), rate };
      if (changed) recount(runtimeOf().engine.position());
    },
    gridReplaced: () => {
      recount(pending?.headFrame ?? runtimeOf().engine.position());
    },
    recountWithClickOff: () => recountWith(false),
    recountWithClickOn: () => recountWith(true),
    endCountNow: () => {
      if (counting()) startNow();
    },
  };
}
