import type {
  Json,
  PersistedToolStore,
  ToneConstants,
  ToneInstrument,
  ToolData,
  ToolStateUpdate,
  ToolTone,
} from '@kitbag/core-plugin-api';
import { useSyncExternalStore } from 'react';

import type { DroneHost } from '../logic/droneStore.ts';

export const OK = 0;
export const BUSY = 4;
export const A4_DEFAULT = 440;
export const REED = 2;

const INTERVALS = [
  { numerator: 2, denominator: 1, centsFromEqual: 0 },
  { numerator: 1, denominator: 1, centsFromEqual: 0 },
];

export const CONSTANTS: ToneConstants = {
  voices: { drone: 0, note: 1 },
  voicings: { root: 0, rootFifth: 1, major: 2, minor: 3, diminished: 4 },
  timbres: [
    { id: 0, name: 'Sine' },
    { id: 1, name: 'Soft' },
    { id: REED, name: 'Reed' },
    { id: 3, name: 'Organ' },
    { id: 4, name: 'Piano' },
    { id: 5, name: 'Pad' },
    { id: 6, name: 'Guitar' },
    { id: 7, name: 'Strings' },
  ],
  instruments: [
    { id: 4, name: 'Piano', fadesToHold: true },
    { id: 5, name: 'Pad', fadesToHold: false },
    { id: 6, name: 'Guitar', fadesToHold: true },
    { id: 7, name: 'Strings', fadesToHold: false },
    { id: 0, name: 'Sine', fadesToHold: false },
  ],
  noteBounds: { min: 0, max: 127 },
  levelBounds: { min: 0, max: 1 },
  fineCentsBounds: { min: -50, max: 50 },
  detuneCentsBounds: { min: -100, max: 100 },
  intervalCount: INTERVALS.length,
  intervals: INTERVALS,
  defaultNote: 57,
  defaultLevel: 0.5,
  maxNoteMs: 10000,
  noSetting: -1,
  ok: OK,
};

export type ToneCall = readonly [string, ...number[]];

function createStore<S extends object>(initial: S): PersistedToolStore<S> {
  let state = initial;
  const listeners = new Set<(state: S, previous: S) => void>();
  const subscribe = (onChange: () => void) => {
    listeners.add(onChange);
    return () => {
      listeners.delete(onChange);
    };
  };
  const useRead = <T>(selector: (state: S) => T): T =>
    useSyncExternalStore(subscribe, () => selector(state));
  return Object.assign(useRead, {
    hydrated: Promise.resolve(),
    getState: () => state,
    setState: (update: ToolStateUpdate<S>) => {
      const previous = state;
      const patch = typeof update === 'function' ? update(state) : update;
      state = { ...state, ...patch };
      for (const listener of listeners) listener(state, previous);
    },
    subscribe: (listener: (state: S, previous: S) => void) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  });
}

function memoryData(): ToolData {
  const saved = new Map<string, Json>();
  return {
    get: <T extends Json>(key: string) =>
      Promise.resolve((saved.get(key) ?? null) as T | null),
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

export interface FakeHost {
  readonly host: DroneHost;
  readonly calls: ToneCall[];
  readonly a4Writes: number[];
  readonly answer: (result: number | 'reject') => void;
  readonly hold: () => () => void;
  readonly settle: () => Promise<void>;
}

const SETTLE_TURNS = 50;
const NO_GATE = Promise.resolve();

export function fakeHost(): FakeHost {
  const calls: ToneCall[] = [];
  const a4Writes: number[] = [];
  let gate = NO_GATE;
  let result: number | 'reject' = OK;
  const a4 = createStore({ hz: A4_DEFAULT });
  const [firstInstrument] = CONSTANTS.instruments;
  if (firstInstrument === undefined) throw new Error('no instrument');
  const shared = createStore<{ instrument: ToneInstrument }>({
    instrument: firstInstrument,
  });
  const send =
    (name: string) =>
    async (...args: number[]): Promise<number> => {
      calls.push([name, ...args]);
      await gate;
      if (result === 'reject') throw new Error('native call failed');
      return result;
    };
  const tone: ToolTone = {
    start: send('start'),
    play: send('play'),
    stop: send('stop'),
    setNote: send('setNote'),
    setInterval: send('setInterval'),
    setVoicing: send('setVoicing'),
    setTimbre: send('setTimbre'),
    setFineCents: send('setFineCents'),
    setLevel: send('setLevel'),
    instrument: {
      use: () => shared((s) => s.instrument),
      get: () => shared.getState().instrument,
      set: (id) => {
        const picked = CONSTANTS.instruments.find((i) => i.id === id);
        calls.push(['setInstrument', id]);
        if (picked !== undefined) shared.setState({ instrument: picked });
      },
      audition: (rootMidi) => {
        calls.push(['audition', rootMidi]);
      },
    },
    reads: { sounding: () => false, field: () => CONSTANTS.noSetting },
    writeDetune: () => undefined,
    constants: CONSTANTS,
  };
  const host: DroneHost = {
    data: memoryData(),
    store: { createToolStore: createStore },
    tone,
    a4: {
      useHz: () => a4((s) => s.hz),
      getHz: () => a4.getState().hz,
      setHz: (hz) => {
        a4.setState({ hz });
        a4Writes.push(hz);
      },
      range: { min: 415, max: 466, default: A4_DEFAULT },
    },
  };
  return {
    host,
    calls,
    a4Writes,
    answer: (next) => {
      result = next;
    },
    hold: () => {
      let release: () => void = () => undefined;
      gate = new Promise<void>((resolve) => {
        release = resolve;
      });
      return release;
    },
    settle: async () => {
      for (let turn = 0; turn < SETTLE_TURNS; turn += 1)
        await Promise.resolve();
    },
  };
}
