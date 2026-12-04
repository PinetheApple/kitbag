import type {
  DroneSheetProps,
  Json,
  PersistedToolStore,
  PersistedToolStoreOptions,
  ToneInstrument,
  ToolDrone,
  ToolHost,
  ToolOutputRoute,
  ToolStore,
  ToolData,
  ToolStoreFactory,
  ToolTone,
  ToolTuner,
} from '@kitbag/core-plugin-api';
import { createElement, useSyncExternalStore } from 'react';
import { View } from 'react-native';
import { vi } from 'vitest';

import { scopedToolStoreFactory } from '@kitbag/core-state/src/toolStore/scopedToolStoreFactory.ts';

import type { IntonationState } from '../context.ts';
import { HISTORY_KEY, type SavedHistory } from '../logic.ts';
import { FIFTH_INTERVAL, INTERVAL_COUNT } from './earText.ts';

export const OK = 0;
export const NOTE_VOICE = 1;
export const A3 = 57;
const C3 = 48;
export const MIC_DENIED = -2;
const NO_NOTE = -1;
const TUNER_TARGET = 64;
export const PURE_FIFTH_CENTS_FROM_EQUAL = 1.955;
const PURE_FIFTH = {
  numerator: 3,
  denominator: 2,
  centsFromEqual: PURE_FIFTH_CENTS_FROM_EQUAL,
};
const PURE_UNISON = { numerator: 1, denominator: 1, centsFromEqual: 0 };

export interface Deferred<T> {
  readonly promise: Promise<T>;
  readonly resolve: (value: T) => void;
}

export function deferred<T>(): Deferred<T> {
  let resolve: (value: T) => void = () => undefined;
  const promise = new Promise<T>((settle) => {
    resolve = settle;
  });
  return { promise, resolve };
}

export const INSTRUMENTS: readonly ToneInstrument[] = [
  { id: 4, name: 'Piano', fadesToHold: true },
  { id: 5, name: 'Pad', fadesToHold: false },
  { id: 6, name: 'Guitar', fadesToHold: true },
  { id: 7, name: 'Strings', fadesToHold: false },
  { id: 0, name: 'Sine', fadesToHold: false },
];

export function fakeInstrument() {
  const [first] = INSTRUMENTS;
  if (first === undefined) throw new Error('no instrument');
  let current: ToneInstrument = first;
  const listeners = new Set<() => void>();
  const subscribe = (listener: () => void) => {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  };
  return {
    use: () => useSyncExternalStore(subscribe, () => current),
    get: () => current,
    set: vi.fn((id: number) => {
      current = INSTRUMENTS.find((i) => i.id === id) ?? current;
      listeners.forEach((listener) => {
        listener();
      });
    }),
    audition: vi.fn(),
  };
}

export function fakeTone() {
  const command = () => vi.fn(() => Promise.resolve(OK));
  return {
    start: command(),
    play: command(),
    stop: command(),
    setNote: command(),
    setInterval: command(),
    setVoicing: command(),
    setTimbre: command(),
    setFineCents: command(),
    setLevel: command(),
    instrument: fakeInstrument(),
    reads: { sounding: () => false, field: () => 0 },
    writeDetune: vi.fn(),
    constants: {
      voices: { drone: 0, note: NOTE_VOICE },
      voicings: { root: 0, rootFifth: 1, major: 2, minor: 3, diminished: 4 },
      timbres: [],
      instruments: INSTRUMENTS,
      noteBounds: { min: 0, max: 127 },
      levelBounds: { min: 0, max: 1 },
      fineCentsBounds: { min: -50, max: 50 },
      detuneCentsBounds: { min: -100, max: 100 },
      intervalCount: INTERVAL_COUNT,
      intervals: Array.from({ length: INTERVAL_COUNT }, (_, index) =>
        index === FIFTH_INTERVAL ? PURE_FIFTH : PURE_UNISON,
      ),
      defaultNote: A3,
      defaultLevel: 1,
      maxNoteMs: 0,
      noSetting: -1,
      ok: OK,
    },
  } satisfies ToolTone;
}

export interface FakePitch {
  heard: boolean;
  cents: number;
  noSound?: boolean;
}

export function fakeTuner(pitch: FakePitch = { heard: false, cents: 0 }) {
  return {
    start: vi.fn(() => Promise.resolve(OK)),
    stop: vi.fn(() => Promise.resolve()),
    setChromatic: vi.fn(() => Promise.resolve(OK)),
    setTargetNote: vi.fn(() => Promise.resolve(OK)),
    reads: {
      cents: () => pitch.cents,
      measuredNote: () => 0,
      targetNote: () => (pitch.heard ? TUNER_TARGET : NO_NOTE),
      canHear: () => pitch.heard,
      noSound: () => pitch.noSound === true,
    },
    noNote: NO_NOTE,
    micDenied: MIC_DENIED,
  } satisfies ToolTuner;
}

export function fakeDrone() {
  let on = false;
  let rootMidi = A3;
  const listeners = new Set<() => void>();
  const set = (next: boolean) => {
    on = next;
    listeners.forEach((listener) => {
      listener();
    });
  };
  const subscribe = (listener: () => void) => {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  };
  const actions = {
    play: vi.fn(() => {
      set(true);
    }),
    stop: vi.fn(() => {
      set(false);
    }),
    setRoot: vi.fn((pitchClass: number) => {
      rootMidi = C3 + pitchClass;
      listeners.forEach((listener) => {
        listener();
      });
    }),
  };
  function Sheet({ onClose }: DroneSheetProps) {
    return createElement(View, {
      accessibilityLabel: 'Drone sheet',
      onAccessibilityEscape: onClose,
    });
  }
  const drone: ToolDrone = {
    Sheet,
    actions,
    useOn: () => useSyncExternalStore(subscribe, () => on),
    useRootMidi: () => useSyncExternalStore(subscribe, () => rootMidi),
    useVoicing: () => 'Root',
    useSummary: () => 'A3 · root · Piano',
  };
  return drone;
}

export function fakeOutputRoute() {
  let onSpeaker = true;
  const listeners = new Set<() => void>();
  const subscribe = (listener: () => void) => {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  };
  const route: ToolOutputRoute = {
    useOnSpeaker: () => useSyncExternalStore(subscribe, () => onSpeaker),
  };
  const setSpeaker = (next: boolean) => {
    onSpeaker = next;
    listeners.forEach((listener) => {
      listener();
    });
  };
  return { route, setSpeaker };
}

export type SavedData = Map<string, Json>;

interface Persistence {
  readonly saved: SavedData;
  readonly load: Promise<void>;
}

function heldData({ saved, load }: Persistence): ToolData {
  return {
    get: async <T extends Json>(key: string) => {
      await load;
      return (saved.get(key) ?? null) as T | null;
    },
    set: (key, value) => {
      saved.set(key, value);
      return Promise.resolve();
    },
    remove: (key) => {
      saved.delete(key);
      return Promise.resolve();
    },
  };
}

interface Flushable {
  readonly flush: () => Promise<void>;
}

export function fakeStores(persistence: Persistence) {
  const made: ToolStore<IntonationState>[] = [];
  const persisted = new Map<string, PersistedToolStore<object>>();
  const flushable: Flushable[] = [];
  const real = scopedToolStoreFactory(heldData(persistence), (error) => {
    throw error;
  });
  const create = <S extends object>(
    initial: S,
    options?: PersistedToolStoreOptions,
  ): ToolStore<S> => {
    if (options === undefined) {
      const store = real.createToolStore(initial);
      made.push(store as unknown as ToolStore<IntonationState>);
      return store;
    }
    const store = real.createToolStore(initial, options);
    persisted.set(options.persist.key, store);
    flushable.push(store as unknown as Flushable);
    return store;
  };
  const factory = { createToolStore: create } as ToolStoreFactory;
  const history = () => {
    const store = persisted.get(HISTORY_KEY);
    if (store === undefined) throw new Error('no history store');
    return store as PersistedToolStore<SavedHistory>;
  };
  const flush = async () => {
    await Promise.all(flushable.map((store) => store.flush()));
  };
  return { factory, made, history, flush };
}

export function fakeHost(
  withDrone = true,
  saved: SavedData = new Map(),
  load: Promise<void> = Promise.resolve(),
) {
  const tone = fakeTone();
  const pitch: FakePitch = { heard: false, cents: 0 };
  const tuner = fakeTuner(pitch);
  const stores = fakeStores({ saved, load });
  const drone = fakeDrone();
  const output = fakeOutputRoute();
  let installed = withDrone;
  const host = {
    engine: {} as ToolHost['engine'],
    store: stores.factory,
    data: {} as ToolHost['data'],
    listening: {} as ToolHost['listening'],
    metronome: {} as ToolHost['metronome'],
    tone,
    tuner,
    a4: {
      useHz: () => 440,
      getHz: () => 440,
      setHz: vi.fn(),
      range: { min: 415, max: 466, default: 440 },
    },
    haptics: { confirm: vi.fn(), reject: vi.fn() },
    screen: {
      useInsets: () => ({ top: 0, bottom: 0 }),
      useBack: () => vi.fn(),
    },
    useDroneAbsent: () => null,
    outputRoute: output.route,
  } satisfies ToolHost;
  Object.defineProperty(host, 'drone', {
    get: () => (installed ? drone : undefined),
    enumerable: true,
  });
  return {
    host,
    tone,
    tuner,
    pitch,
    drone,
    setSpeaker: output.setSpeaker,
    switchDrone: (on: boolean) => {
      installed = on;
    },
    haptics: host.haptics,
    stores: stores.made,
    history: stores.history,
    flush: stores.flush,
    saved,
  };
}
