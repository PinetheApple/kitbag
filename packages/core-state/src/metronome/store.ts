import {
  KB_ACCENT,
  KB_BPM_REFERENCE_DENOMINATOR,
  KB_COUNT_IN_OFF,
  KB_DEFAULT_SOUNDS,
  KB_DEFAULT_COUNT_IN_SOUND,
  KB_LATENCY_OFFSET_MS_BOUNDS,
  KB_MUTE_BARS_BOUNDS,
  KB_POLY_AGAINST_BAR,
  KB_RAMP_UNIT,
  KB_SUBDIVISION_BOUNDS,
  acquireEngineHold,
  type KbCountInBars,
  type KbDenominator,
} from '@kitbag/core-native';
import { createStore, type StoreApi } from 'zustand/vanilla';

import { mixerClick, type MixerClick } from '../stemPlayer/mixerClick.ts';
import {
  clearStartFailed,
  START_ORIGIN,
  startWatch,
  type StartOrigin,
  type StartWatch,
} from '../startOutcome.ts';
import {
  defaultCommands,
  defaultEngineBpm,
  defaultNowFrame,
  type EngineBpm,
  type MetronomeCommands,
  type NowFrame,
} from './commands.ts';
import { yieldableCommands } from './engineYield.ts';
import {
  clamp,
  roundToEngineBpm,
  withinBpmBounds,
  initialAccents,
  isBuiltInSoundId,
  isCountInBars,
  isSoundId,
  mergeSounds,
  normalizeRamp,
  volumeOf,
  type CountInConfig,
  type PerAccentSounds,
  type RampConfig,
} from './config.ts';
import { DEFAULT_COUNT_IN_SCOPE, type CountInScope } from './countInScope.ts';
import { patternActions } from './patternActions.ts';
import {
  IDLE_PRACTICE,
  practiceAfterRunning,
  resetPracticeClock,
  type PracticeClock,
} from './practice.ts';
import { guardSongClick } from './songClickGuard.ts';

export {
  BPM_BOUNDS,
  type CountInConfig,
  type PerAccentSounds,
  type RampConfig,
} from './config.ts';

export type Denominator = KbDenominator;
export type CountInBars = KbCountInBars;

export interface BarMuteConfig {
  readonly enabled: boolean;
  readonly playBars: number;
  readonly muteBars: number;
}

export interface MetronomeConfig {
  readonly bpm: number;
  readonly beatsPerBar: number;
  readonly denominator: Denominator;
  readonly subdivision: number;
  readonly accents: readonly KB_ACCENT[];
  readonly polyEnabled: boolean;
  readonly polyBeats: number;
  readonly polyAgainst: number;
  readonly polyAccents: readonly KB_ACCENT[];
  readonly sounds: PerAccentSounds;
  readonly volume: number;
  readonly latencyOffset: number;
  readonly ramp: RampConfig;
  readonly barMute: BarMuteConfig;
  readonly countIn: CountInConfig;
  readonly countInScope: CountInScope;
  readonly running: boolean;
  readonly startFailedAt: number | null;
  readonly practice: PracticeClock;
}

export interface MetronomeActions {
  setTempo: (bpm: number) => void;
  nudgeTempo: (delta: number, from?: number) => void;
  resetPractice: () => void;
  syncTempoFromEngine: () => void;
  readTempo: () => number;
  setBeats: (beatsPerBar: number, denominator: number) => void;
  setSubdivision: (subdivision: number) => void;
  cycleAccent: (beat: number) => void;
  setAccents: (accents: readonly KB_ACCENT[]) => void;
  setPoly: (enabled: boolean, beats: number) => void;
  setPolyAgainst: (against: number) => void;
  stepPolyAgainst: (delta: number) => void;
  cyclePolyAccent: (beat: number) => void;
  setPolyAccents: (accents: readonly KB_ACCENT[]) => void;
  setSounds: (normal: number, accent: number) => void;
  previewSound: (sound: number, accented: boolean) => void;
  previewSelectedSlot: (sound: number, accented: boolean) => void;
  holdEngine: () => () => void;
  yieldEngine: () => () => void;
  setVolume: (volume: number) => void;
  setLatency: (latencyMs: number) => void;
  setRamp: (config: RampConfig) => void;
  setBarMute: (config: BarMuteConfig) => void;
  setCountIn: (config: CountInConfig) => void;
  setCountInScope: (scope: CountInScope) => void;
  owePattern: () => void;
  givePatternBack: () => void;
  onStarting: (listener: () => void) => () => void;
  start: () => void;
  startFromCard: () => void;
  stop: () => void;
  pause: () => void;
  dismissStartFailed: () => void;
}

export type MetronomeStore = MetronomeConfig & MetronomeActions;

export const DEFAULT_BPM = 120;
const DEFAULT_BEATS = 4;
const DEFAULT_DENOMINATOR: Denominator = KB_BPM_REFERENCE_DENOMINATOR;
export const DEFAULT_POLY_BEATS = 3;
export const DEFAULT_VOLUME = 1;
export const DEFAULT_TRAINER_BARS = 4;
export const DEFAULT_RAMP_STEP_BPM = 5;

export function initialConfig(): MetronomeConfig {
  return {
    bpm: DEFAULT_BPM,
    beatsPerBar: DEFAULT_BEATS,
    denominator: DEFAULT_DENOMINATOR,
    subdivision: KB_SUBDIVISION_BOUNDS.min,
    accents: initialAccents(DEFAULT_BEATS),
    polyEnabled: false,
    polyBeats: DEFAULT_POLY_BEATS,
    polyAgainst: KB_POLY_AGAINST_BAR,
    polyAccents: initialAccents(DEFAULT_POLY_BEATS),
    sounds: { ...KB_DEFAULT_SOUNDS },
    volume: DEFAULT_VOLUME,
    latencyOffset: 0,
    ramp: {
      enabled: false,
      startBpm: DEFAULT_BPM,
      targetBpm: DEFAULT_BPM,
      stepBpm: DEFAULT_RAMP_STEP_BPM,
      interval: DEFAULT_TRAINER_BARS,
      unit: KB_RAMP_UNIT.KB_RAMP_BARS,
      loop: false,
    },
    barMute: {
      enabled: false,
      playBars: DEFAULT_TRAINER_BARS,
      muteBars: DEFAULT_TRAINER_BARS,
    },
    countIn: {
      bars: KB_COUNT_IN_OFF,
      distinct: true,
      sound: KB_DEFAULT_COUNT_IN_SOUND,
    },
    countInScope: DEFAULT_COUNT_IN_SCOPE,
    running: false,
    startFailedAt: null,
    practice: IDLE_PRACTICE,
  };
}

type Set = StoreApi<MetronomeStore>['setState'];
type SongClick = Pick<MixerClick, 'active' | 'release'>;
type Get = StoreApi<MetronomeStore>['getState'];

type PressStart = (origin: StartOrigin) => (result: Promise<number>) => void;

// The practice stretch it opened closes at the press, so it counts nothing.
function refusedStarts(
  set: Set,
  now: () => number,
  watch: StartWatch,
): PressStart {
  return (origin) => {
    const pressedAt = now();
    return (result) => {
      watch.started(result, () => {
        set((s) => ({
          running: false,
          startFailedAt: origin === START_ORIGIN.app ? now() : s.startFailedAt,
          practice: practiceAfterRunning(s.practice, false, pressedAt),
        }));
      });
    };
  };
}

// Commands queue until the device opens, so a stopped engine's tempo is stale.
function readEngineTempo(engineBpm: EngineBpm, fallback: number): number {
  let bpm: number;
  try {
    bpm = engineBpm();
  } catch {
    return fallback;
  }
  return Number.isFinite(bpm) ? roundToEngineBpm(bpm) : fallback;
}

interface EngineTempo {
  readonly read: () => number;
  readonly sync: () => void;
}

function engineTempoOf(
  set: Set,
  get: Get,
  engineBpm: EngineBpm,
  yielded: () => boolean,
): EngineTempo {
  const read = (): number => {
    const state = get();
    return state.running && !yielded()
      ? readEngineTempo(engineBpm, state.bpm)
      : state.bpm;
  };
  return {
    read,
    sync: () => {
      set({ bpm: read() });
    },
  };
}

function soundActions(
  set: Set,
  get: Get,
  commands: MetronomeCommands,
  engineHeld: () => boolean,
): Pick<
  MetronomeActions,
  'setSounds' | 'previewSound' | 'setVolume' | 'setLatency' | 'setCountIn'
> {
  return {
    setSounds: (normal, accent) => {
      const sounds = mergeSounds(get().sounds, normal, accent);
      if (sounds === undefined) return;
      set({ sounds });
      commands.setSounds(sounds.normal, sounds.accent);
    },

    previewSound: (sound, accented) => {
      if (!isSoundId(sound) || !engineHeld()) return;
      commands.previewSound(sound, accented);
    },

    setVolume: (volume) => {
      const next = volumeOf(volume);
      set({ volume: next });
      commands.setVolume(next);
    },

    setLatency: (latencyMs) => {
      const next = clamp(
        latencyMs,
        KB_LATENCY_OFFSET_MS_BOUNDS.min,
        KB_LATENCY_OFFSET_MS_BOUNDS.max,
      );
      set({ latencyOffset: next });
      commands.setLatencyOffset(next);
    },

    setCountIn: (config) => {
      const prev = get().countIn;
      const countIn: CountInConfig = {
        bars: isCountInBars(config.bars) ? config.bars : prev.bars,
        distinct: config.distinct,
        sound: isBuiltInSoundId(config.sound) ? config.sound : prev.sound,
      };
      set({ countIn });
      commands.setCountIn(countIn.bars, countIn.distinct, countIn.sound);
    },
  };
}

function tempoActions(
  set: Set,
  get: Get,
  commands: MetronomeCommands,
  tempo: EngineTempo,
): Pick<
  MetronomeActions,
  'setTempo' | 'nudgeTempo' | 'syncTempoFromEngine' | 'readTempo' | 'setRamp'
> {
  return {
    setTempo: (bpm) => {
      const next = withinBpmBounds(bpm);
      set((s) => ({ bpm: next, ramp: { ...s.ramp, enabled: false } }));
      commands.setTempo(next);
    },

    nudgeTempo: (delta, from) => {
      const base = from === undefined ? tempo.read() : roundToEngineBpm(from);
      get().setTempo(base + delta);
    },

    syncTempoFromEngine: tempo.sync,

    readTempo: tempo.read,

    setRamp: (config) => {
      const ramp = normalizeRamp(config);
      if (ramp === undefined) return;
      // The engine jumps to the start tempo when it arms a ramp (ArmRamp).
      set(ramp.enabled ? { ramp, bpm: ramp.startBpm } : { ramp });
      commands.setRamp(
        ramp.enabled,
        ramp.startBpm,
        ramp.targetBpm,
        ramp.stepBpm,
        ramp.interval,
        ramp.unit,
        ramp.loop,
      );
      if (!ramp.enabled) tempo.sync();
    },
  };
}

function transportActions(
  set: Set,
  commands: MetronomeCommands,
  nowFrame: NowFrame,
  tempo: EngineTempo,
  pressStart: PressStart,
  beforeStart: () => void,
): Pick<
  MetronomeActions,
  'setBarMute' | 'start' | 'startFromCard' | 'stop' | 'pause'
> {
  const start = (origin: StartOrigin) => {
    beforeStart();
    const refusable = pressStart(origin);
    const started = commands.metronomeStart(nowFrame());
    set({ running: true });
    refusable(started);
  };
  return {
    setBarMute: (config) => {
      const barMute = {
        enabled: config.enabled,
        playBars: clamp(
          config.playBars,
          KB_MUTE_BARS_BOUNDS.min,
          KB_MUTE_BARS_BOUNDS.max,
        ),
        muteBars: clamp(
          config.muteBars,
          KB_MUTE_BARS_BOUNDS.min,
          KB_MUTE_BARS_BOUNDS.max,
        ),
      };
      set({ barMute });
      commands.setBarMute(barMute.enabled, barMute.playBars, barMute.muteBars);
    },

    start: () => {
      start(START_ORIGIN.app);
    },

    startFromCard: () => {
      start(START_ORIGIN.card);
    },

    stop: () => {
      tempo.sync();
      commands.metronomeStop();
      set({ running: false });
    },

    pause: () => {
      tempo.sync();
      commands.metronomePause();
      set({ running: false });
    },
  };
}

export function createMetronomeStore(
  commands: MetronomeCommands = defaultCommands,
  nowFrame: NowFrame = defaultNowFrame,
  engineBpm: EngineBpm = defaultEngineBpm,
  now: () => number = Date.now,
  songClick: SongClick = mixerClick,
): StoreApi<MetronomeStore> {
  let holds = 0;
  const starting = new Set<() => void>();
  // A song count keeps the click active after release, and the count's voice is
  // copied when it arms, so a running standalone takes its pattern at once.
  const yielding = yieldableCommands(commands);
  const guard = guardSongClick(
    yielding.commands,
    () => songClick.active() && !store.getState().running,
    () => store.getState(),
  );
  const engine = guard.commands;
  const starts = startWatch();
  const store = createStore<MetronomeStore>((set, get) => {
    const tempo = engineTempoOf(set, get, engineBpm, yielding.yielded);
    const pressStart = refusedStarts(set, now, starts);
    return {
      ...initialConfig(),
      ...patternActions(set, get, engine),
      ...soundActions(set, get, engine, () => holds > 0),
      ...tempoActions(set, get, engine, tempo),
      ...transportActions(set, engine, nowFrame, tempo, pressStart, () => {
        for (const listener of starting) listener();
        // Left locked, the song's grid would clock this start and its stop end it.
        songClick.release();
        guard.restore();
      }),
      holdEngine: () => {
        const release = acquireEngineHold(commands);
        let held = true;
        holds++;
        return () => {
          if (!held) return;
          held = false;
          holds--;
          release();
        };
      },
      yieldEngine: yielding.yieldEngine,
      // The engine previews on the selected slot, so this sounds while yielded.
      previewSelectedSlot: (sound, accented) => {
        if (isSoundId(sound) && holds > 0)
          commands.previewSound(sound, accented);
      },
      setCountInScope: (countInScope) => {
        set({ countInScope });
      },
      owePattern: guard.owe,
      givePatternBack: () => {
        guard.owe();
        guard.restore();
      },
      onStarting: (listener) => {
        starting.add(listener);
        return () => {
          starting.delete(listener);
        };
      },
      resetPractice: () => {
        set((s) => ({ practice: resetPracticeClock(s.practice, now()) }));
      },
      dismissStartFailed: () => {
        clearStartFailed(set, get);
      },
    };
  });
  // Every way playback starts or stops, including the notification, goes through running.
  store.subscribe((state, previous) => {
    if (state.running === previous.running) return;
    if (state.running) guard.restore();
    else starts.superseded();
    store.setState({
      practice: practiceAfterRunning(state.practice, state.running, now()),
      ...(state.running ? { startFailedAt: null } : {}),
    });
  });
  return store;
}

export const metronomeStore = createMetronomeStore();
