/* eslint-disable @typescript-eslint/no-deprecated */
import { SheetHost, ThemeProvider } from '@kitbag/core-design';
import type {
  DroneSheetProps,
  ToolDrone,
  ToolHost,
  ToolStore,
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
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { IntonationState } from '../context.ts';
import { register } from '../register.tsx';
import type { TuneByEarScreenProps } from './TuneByEarScreen.tsx';

(
  globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

interface PanConfig {
  readonly onActivate: (event: unknown) => void;
  readonly onUpdate: (event: { readonly translationX: number }) => void;
  readonly onDeactivate: (event: { readonly canceled: boolean }) => void;
}

const pan = vi.hoisted(() => ({ config: null as unknown }));
const hops = vi.hoisted(() => ({ count: 0 }));

vi.mock('react-native-gesture-handler', async (original) => ({
  ...(await original<Record<string, unknown>>()),
  usePanGesture: (config: unknown) => {
    pan.config = config;
    return {};
  },
}));

vi.mock('react-native-worklets', async (original) => ({
  ...(await original<Record<string, unknown>>()),
  scheduleOnRN: (
    callback: (...args: unknown[]) => void,
    ...args: unknown[]
  ) => {
    hops.count++;
    callback(...args);
  },
}));

const OK = 0;
const NOTE_VOICE = 1;
const A3 = 57;
const FIFTH = 7;
const STRIP_WIDTH = 400;
const SHARP_OFFSET_RNG = 0.15;
const OFFSET_AT_15 = 23;
const IN_BAND_DRAG = -80;
const INSETS = { top: 0, bottom: 0 };

function fakeTone() {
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
    reads: { sounding: () => false, field: () => 0 },
    writeDetune: vi.fn(),
    constants: {
      voices: { drone: 0, note: NOTE_VOICE },
      voicings: { root: 0, rootFifth: 1, major: 2, minor: 3, diminished: 4 },
      timbres: [],
      noteBounds: { min: 0, max: 127 },
      levelBounds: { min: 0, max: 1 },
      fineCentsBounds: { min: -50, max: 50 },
      detuneCentsBounds: { min: -100, max: 100 },
      intervalCount: 13,
      defaultNote: A3,
      defaultLevel: 1,
      maxNoteMs: 0,
      noSetting: -1,
      ok: OK,
    },
  } satisfies ToolTone;
}

function fakeTuner() {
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
    },
    noNote: -1,
    micDenied: -2,
  } satisfies ToolTuner;
}

function fakeDrone() {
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
    useRootMidi: () => A3,
    useSummary: () => 'Root · Sine',
  };
  return drone;
}

function fakeStores() {
  const made: ToolStore<IntonationState>[] = [];
  const factory: ToolStoreFactory = {
    createToolStore: <S extends object>(initial: S): ToolStore<S> => {
      let state = initial;
      const listeners = new Set<(now: S, before: S) => void>();
      const subscribe = (listener: (now: S, before: S) => void) => {
        listeners.add(listener);
        return () => {
          listeners.delete(listener);
        };
      };
      const store = Object.assign(
        function useStore<T>(selector: (s: S) => T): T {
          return useSyncExternalStore(subscribe, () => selector(state));
        },
        {
          getState: () => state,
          setState: (update: Partial<S> | ((s: S) => Partial<S>)) => {
            const before = state;
            const patch = typeof update === 'function' ? update(state) : update;
            state = { ...state, ...patch };
            listeners.forEach((listener) => {
              listener(state, before);
            });
          },
          subscribe,
        },
      );
      made.push(store as unknown as ToolStore<IntonationState>);
      return store;
    },
  };
  return { factory, made };
}

function fakeHost(withDrone = true) {
  const tone = fakeTone();
  const tuner = fakeTuner();
  const stores = fakeStores();
  const drone = withDrone ? fakeDrone() : undefined;
  const host = {
    engine: {} as ToolHost['engine'],
    store: stores.factory,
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
    ...(drone === undefined ? {} : { drone }),
  } satisfies ToolHost;
  return { host, tone, tuner, drone, stores: stores.made };
}

function tick(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

function textOf(node: ReactTestInstance | string): string {
  if (typeof node === 'string') return node;
  return node.children.map(textOf).join('');
}

let mounted: ReactTestRenderer | undefined;

async function mount(withDrone = true) {
  const fakes = fakeHost(withDrone);
  const plugin = register(fakes.host);
  const route = plugin.routes[0];
  if (route === undefined) throw new Error('no route');
  const screen = route.screen as ComponentType<TuneByEarScreenProps>;
  let renderer: ReactTestRenderer | undefined;
  await act(async () => {
    renderer = create(
      <ThemeProvider mode="dark">
        <SheetHost topInset={0}>
          {createElement(screen, { insets: INSETS })}
        </SheetHost>
      </ThemeProvider>,
    );
    await tick();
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
      await tick();
    });
  };
  const store = fakes.stores[0];
  if (store === undefined) throw new Error('no store');
  return {
    ...fakes,
    store,
    texts,
    has: (text: string) => texts().includes(text),
    byLabel,
    press,
    layout: () => {
      const strip = byLabel('Tone').findAll(
        (node) => typeof node.props.onLayout === 'function',
      )[0];
      if (strip === undefined) throw new Error('no strip');
      act(() => {
        (strip.props.onLayout as (event: unknown) => void)({
          nativeEvent: { layout: { width: STRIP_WIDTH } },
        });
      });
    },
  };
}

type Screen = Awaited<ReturnType<typeof mount>>;

function gesture(): PanConfig {
  if (pan.config === null) throw new Error('no pan gesture');
  return pan.config as PanConfig;
}

function drag(translations: readonly number[]) {
  act(() => {
    gesture().onActivate({});
    for (const translationX of translations)
      gesture().onUpdate({ translationX });
  });
}

async function release(canceled = false) {
  await act(async () => {
    gesture().onDeactivate({ canceled });
    await tick();
  });
}

async function answerInBand(screen: Screen) {
  drag([IN_BAND_DRAG]);
  await release();
}

function lastDetune(screen: Screen): unknown[] | undefined {
  return screen.tone.writeDetune.mock.calls.at(-1);
}

function disabled(node: ReactTestInstance): boolean {
  return (
    (node.props.accessibilityState as { disabled?: boolean }).disabled === true
  );
}

beforeEach(() => {
  hops.count = 0;
  pan.config = null;
  vi.spyOn(Math, 'random').mockReturnValue(SHARP_OFFSET_RNG);
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
});

afterEach(() => {
  const done = mounted;
  if (done !== undefined)
    act(() => {
      done.unmount();
    });
  mounted = undefined;
  vi.restoreAllMocks();
});

describe('Tune by ear', () => {
  it('shows the idle target with Flatter and Sharper off', async () => {
    const screen = await mount();
    expect(screen.has('E4')).toBe(true);
    expect(screen.has('Target · 5th above A3')).toBe(true);
    expect(
      screen.has('Plays the drone, then a detuned tone. No microphone.'),
    ).toBe(true);
    expect(disabled(screen.byLabel('Flatter, 1 cent'))).toBe(true);
    expect(disabled(screen.byLabel('Sharper, 1 cent'))).toBe(true);
  });

  it('plays the drone, then the target detuned from the middle of the strip', async () => {
    const screen = await mount();
    await screen.press('Start');
    expect(screen.drone?.actions.play).toHaveBeenCalledOnce();
    expect(screen.tone.setNote).toHaveBeenCalledWith(NOTE_VOICE, A3);
    expect(screen.tone.setInterval).toHaveBeenCalledWith(NOTE_VOICE, FIFTH);
    expect(screen.tone.start).toHaveBeenCalledWith(NOTE_VOICE);
    expect(lastDetune(screen)).toEqual([NOTE_VOICE, OFFSET_AT_15]);
    expect(screen.has('Listen · let go to answer')).toBe(true);
  });

  it('retunes on the UI thread while dragging and submits once on release', async () => {
    const screen = await mount();
    await screen.press('Start');
    screen.layout();
    drag([-20, -40, -60, IN_BAND_DRAG]);
    expect(hops.count).toBe(0);
    expect(lastDetune(screen)).toEqual([NOTE_VOICE, OFFSET_AT_15 - 20]);
    expect(screen.has('Listen · let go to answer')).toBe(true);
    await release();
    expect(hops.count).toBe(1);
    expect(screen.has('+3 ¢')).toBe(true);
    expect(screen.has('In band · 3 ¢ sharp · 80 points')).toBe(true);
    expect(screen.byLabel('80, Score')).toBeDefined();
    expect(screen.tone.stop).toHaveBeenCalledWith(NOTE_VOICE);
  });

  it('does not answer when the drag is cancelled', async () => {
    const screen = await mount();
    await screen.press('Start');
    screen.layout();
    drag([IN_BAND_DRAG]);
    await release(true);
    expect(hops.count).toBe(0);
    expect(screen.has('Listen · let go to answer')).toBe(true);
  });

  it('moves 1 ¢ per Flatter or Sharper and answers on Check', async () => {
    const screen = await mount();
    await screen.press('Start');
    await screen.press('Sharper, 1 cent');
    expect(lastDetune(screen)).toEqual([NOTE_VOICE, OFFSET_AT_15 + 1]);
    await screen.press('Sharper, 1 cent');
    await screen.press('Flatter, 1 cent');
    expect(lastDetune(screen)).toEqual([NOTE_VOICE, OFFSET_AT_15 + 1]);
    expect(screen.has('Listen · let go to answer')).toBe(true);
    await screen.press('Check');
    expect(screen.has('+24 ¢')).toBe(true);
    expect(screen.has('Out of band · 24 ¢ sharp · 0 points')).toBe(true);
    expect(disabled(screen.byLabel('Sharper, 1 cent'))).toBe(true);
  });

  it('tightens the band after three in band in a row', async () => {
    const screen = await mount();
    await screen.press('Start');
    screen.layout();
    await answerInBand(screen);
    await screen.press('Next');
    await answerInBand(screen);
    await screen.press('Next');
    expect(screen.byLabel('±15 ¢, current band')).toBeDefined();
    await answerInBand(screen);
    expect(screen.byLabel('±15 ¢, passed')).toBeDefined();
    expect(screen.byLabel('±10 ¢, current band')).toBeDefined();
    expect(screen.has('Three in a row: the next answer is at ±10 ¢.')).toBe(
      true,
    );
  });

  it('scores nothing out of band and resets the streak', async () => {
    const screen = await mount();
    await screen.press('Start');
    screen.layout();
    await answerInBand(screen);
    await screen.press('Next');
    await answerInBand(screen);
    await screen.press('Next');
    await screen.press('Check');
    expect(screen.has('Out of band · 23 ¢ sharp · 0 points')).toBe(true);
    expect(screen.byLabel('0, Streak, best 2')).toBeDefined();
    expect(screen.byLabel('160, Score')).toBeDefined();
  });

  it('sums up on Stop, keeps the result on the phone and never opens the mic', async () => {
    const screen = await mount();
    await screen.press('Start');
    screen.layout();
    await answerInBand(screen);
    await screen.press('Next');
    await answerInBand(screen);
    await screen.press('Next');
    await screen.press('Check');
    await screen.press('Stop');
    expect(screen.has('Session done')).toBe(true);
    expect(screen.has('67%')).toBe(true);
    expect(screen.has('in band · 2 of 3 answers')).toBe(true);
    expect(screen.has('Stopped')).toBe(true);
    expect(screen.store.getState().history).toMatchObject([
      { mode: 'tuneByEar', answered: 3, inBandCount: 2, score: 160 },
    ]);
    expect(screen.tuner.start).not.toHaveBeenCalled();
  });

  it('ends a 10-answer session by itself', async () => {
    const screen = await mount();
    act(() => {
      screen.store.setState((s) => ({ ear: { ...s.ear, limit: 10 } }));
    });
    await screen.press('Start');
    for (let answer = 1; answer < 10; answer++) {
      await screen.press('Check');
      await screen.press('Next');
    }
    expect(screen.has('Session done')).toBe(false);
    await screen.press('Check');
    expect(screen.has('Session done')).toBe(true);
    expect(screen.has('in band · 0 of 10 answers')).toBe(true);
  });

  it('cannot start without Drone installed', async () => {
    const screen = await mount(false);
    expect(screen.has('Drone is not installed')).toBe(true);
    expect(screen.has('Starts once Drone is installed.')).toBe(true);
    expect(disabled(screen.byLabel('Start'))).toBe(true);
    await screen.press('Start');
    expect(screen.tone.start).not.toHaveBeenCalled();
  });

  it('offers both modes and keeps the choice', async () => {
    const screen = await mount();
    await screen.press('Mode: Tune by ear. Change mode');
    expect(screen.has('Both modes use the same target, drone and bands.')).toBe(
      true,
    );
    await screen.press(
      'Sing or play. The microphone hears you hold the target.',
    );
    expect(screen.store.getState().mode).toBe('singOrPlay');
  });
});
