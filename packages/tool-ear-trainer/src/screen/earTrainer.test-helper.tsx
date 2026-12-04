/* eslint-disable @typescript-eslint/no-deprecated */
import { SheetHost, ThemeProvider, type ThemeMode } from '@kitbag/core-design';
import type {
  DroneAbsent,
  PersistedToolStore,
  PersistedToolStoreOptions,
  ToneCommand,
  ToneInstrument,
  ToneValueCommand,
  ToolDrone,
  ToolHost,
  ToolStoreFactory,
  ToolTone,
  ToolTuner,
} from '@kitbag/core-plugin-api';
import {
  act,
  createElement,
  useSyncExternalStore,
  type ComponentType,
} from 'react';
import { View } from 'react-native';
import {
  create,
  type ReactTestInstance,
  type ReactTestRenderer,
} from 'react-test-renderer';
import { vi } from 'vitest';

import { memoryToolData } from '@kitbag/core-state/src/toolStore/memoryToolData.test-helper.ts';
import { scopedToolStoreFactory } from '@kitbag/core-state/src/toolStore/scopedToolStoreFactory.ts';

import type { EarTrainerState } from '../context.ts';
import { register } from '../register.tsx';
import type { EarTrainerScreenProps } from './EarTrainerScreen.tsx';

export const OK = 0;
export const NOTE_VOICE = 1;
export const A3 = 57;
export const VOICINGS = {
  root: 0,
  rootFifth: 1,
  major: 2,
  minor: 3,
  diminished: 4,
} as const;
const INTERVAL_COUNT = 13;
const INSETS = { top: 0, bottom: 0 };
const PURE_UNISON = { numerator: 1, denominator: 1, centsFromEqual: 0 };
const TIMBRES = [
  { id: 0, name: 'Sine' },
  { id: 4, name: 'Piano' },
];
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
  const command = () => vi.fn<ToneCommand>(() => Promise.resolve(OK));
  const setter = () => vi.fn<ToneValueCommand>(() => Promise.resolve(OK));
  return {
    start: command(),
    play: setter(),
    stop: command(),
    setNote: setter(),
    setInterval: setter(),
    setVoicing: setter(),
    setTimbre: setter(),
    setFineCents: setter(),
    setLevel: setter(),
    instrument: fakeInstrument(),
    reads: { sounding: () => false, field: () => 0 },
    writeDetune: vi.fn(),
    constants: {
      voices: { drone: 0, note: NOTE_VOICE },
      voicings: VOICINGS,
      timbres: TIMBRES,
      instruments: INSTRUMENTS,
      noteBounds: { min: 0, max: 127 },
      levelBounds: { min: 0, max: 1 },
      fineCentsBounds: { min: -50, max: 50 },
      detuneCentsBounds: { min: -100, max: 100 },
      intervalCount: INTERVAL_COUNT,
      intervals: Array.from({ length: INTERVAL_COUNT }, () => PURE_UNISON),
      defaultNote: A3,
      defaultLevel: 1,
      maxNoteMs: 10_000,
      noSetting: -1,
      ok: OK,
    },
  } satisfies ToolTone;
}

export function fakeTuner() {
  return {
    start: vi.fn(() => Promise.resolve(OK)),
    stop: vi.fn(() => Promise.resolve()),
    setChromatic: vi.fn(() => Promise.resolve(OK)),
    setTargetNote: vi.fn(() => Promise.resolve(OK)),
    reads: {
      cents: () => 0,
      measuredNote: () => 0,
      targetNote: () => 0,
      canHear: () => false,
      noSound: () => false,
    },
    noNote: -1,
    micDenied: -2,
  } satisfies ToolTuner;
}

export function fakeDrone() {
  let on = false;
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
    setRoot: vi.fn(),
  };
  function Sheet() {
    return createElement(View, { accessibilityLabel: 'Drone sheet' });
  }
  const drone: ToolDrone = {
    Sheet,
    actions,
    useOn: () => useSyncExternalStore(subscribe, () => on),
    useRootMidi: () => A3,
    useVoicing: () => 'Root',
    useSummary: () => 'A3 · root · Piano',
  };
  return { drone, actions };
}

export function fakeStores(saved = new Map<string, string>()) {
  const made: PersistedToolStore<EarTrainerState>[] = [];
  const errors: unknown[] = [];
  const real = scopedToolStoreFactory(memoryToolData(saved).data, (error) => {
    errors.push(error);
  });
  const create = <S extends object>(
    initial: S,
    options: PersistedToolStoreOptions,
  ): PersistedToolStore<S> => {
    const store = real.createToolStore(initial, options);
    made.push(store as unknown as PersistedToolStore<EarTrainerState>);
    return store;
  };
  const factory = { createToolStore: create } as ToolStoreFactory;
  return { factory, made, saved, errors };
}

function fakeDroneAbsent() {
  let absent: DroneAbsent | null = null;
  const listeners = new Set<() => void>();
  const subscribe = (listener: () => void) => {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  };
  return {
    use: () => useSyncExternalStore(subscribe, () => absent),
    set: (next: DroneAbsent | null) => {
      absent = next;
      listeners.forEach((listener) => {
        listener();
      });
    },
  };
}

export function fakeHost(withDrone: boolean, saved?: Map<string, string>) {
  const tone = fakeTone();
  const tuner = fakeTuner();
  const stores = fakeStores(saved);
  const drone = fakeDrone();
  const absent = fakeDroneAbsent();
  const back = vi.fn();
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
    screen: { useInsets: () => INSETS, useBack: () => back },
    useDroneAbsent: absent.use,
    outputRoute: { useOnSpeaker: () => false },
  } satisfies ToolHost;
  Object.defineProperty(host, 'drone', {
    get: () => (installed ? drone.drone : undefined),
    enumerable: true,
  });
  return {
    host,
    tone,
    tuner,
    drone: drone.actions,
    switchDrone: (on: boolean) => {
      installed = on;
    },
    setDroneAbsent: absent.set,
    droneActions: drone.actions,
    back,
    haptics: host.haptics,
    stores,
  };
}

function textOf(node: ReactTestInstance | string): string {
  if (typeof node === 'string') return node;
  return node.children.map(textOf).join('');
}

export async function flush(ms = 0): Promise<void> {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
}

export interface MountOptions {
  readonly withDrone?: boolean;
  readonly droneAtRegister?: boolean;
  readonly mode?: ThemeMode;
  readonly state?: Partial<EarTrainerState>;
  readonly props?: Partial<EarTrainerScreenProps>;
  readonly asDownloaded?: boolean;
  readonly droneAbsent?: DroneAbsent;
}

let mounted: ReactTestRenderer | undefined;

export function unmountScreen(): void {
  const done = mounted;
  if (done !== undefined) {
    act(() => {
      done.unmount();
    });
  }
  mounted = undefined;
}

export async function mount(options: MountOptions = {}) {
  const withDrone = options.withDrone ?? true;
  const fakes = fakeHost(options.droneAtRegister ?? withDrone);
  const plugin = register(fakes.host);
  fakes.switchDrone(withDrone);
  if (options.droneAbsent !== undefined)
    fakes.setDroneAbsent(options.droneAbsent);
  const route = plugin.routes[0];
  if (route === undefined) throw new Error('no route');
  const store = fakes.stores.made[0];
  if (store === undefined) throw new Error('no store');
  if (options.state !== undefined) store.setState(options.state);
  const shown = options.asDownloaded
    ? createElement(route.screen as ComponentType)
    : createElement(plugin.screens.trainer, {
        insets: INSETS,
        ...options.props,
      });
  let renderer: ReactTestRenderer | undefined;
  await act(async () => {
    renderer = create(
      <ThemeProvider mode={options.mode ?? 'dark'}>
        <SheetHost topInset={0}>{shown}</SheetHost>
      </ThemeProvider>,
    );
    await vi.advanceTimersByTimeAsync(0);
  });
  if (renderer === undefined) throw new Error('screen did not mount');
  mounted = renderer;
  const root = renderer.root;
  const hosts = () => root.findAll((node) => typeof node.type === 'string');
  const texts = () =>
    hosts()
      .filter((node) => String(node.type) === 'Text')
      .map(textOf);
  const byLabel = (label: string): ReactTestInstance => {
    const found = hosts().find(
      (node) => node.props.accessibilityLabel === label,
    );
    if (found === undefined) throw new Error(`no control labelled "${label}"`);
    return found;
  };
  const press = async (label: string) => {
    await act(async () => {
      (byLabel(label).props.onPress as () => void)();
      await vi.advanceTimersByTimeAsync(0);
    });
  };
  return {
    ...fakes,
    drone: withDrone ? fakes.drone : undefined,
    store,
    root,
    texts,
    has: (text: string) => texts().includes(text),
    byLabel,
    press,
    intervals: () => fakes.tone.setInterval.mock.calls.map((call) => call[1]),
    voicings: () => fakes.tone.setVoicing.mock.calls.map((call) => call[1]),
    disabled: (label: string) =>
      (byLabel(label).props.accessibilityState as { disabled?: boolean })
        .disabled === true,
    mark: (label: string) =>
      (byLabel(label).props.accessibilityValue as { text?: string } | undefined)
        ?.text,
  };
}
