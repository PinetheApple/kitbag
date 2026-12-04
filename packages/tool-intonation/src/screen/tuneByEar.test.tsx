/* eslint-disable @typescript-eslint/no-deprecated */
import { SheetHost, ThemeProvider } from '@kitbag/core-design';
import { act, createElement, type ComponentType } from 'react';
import {
  create,
  type ReactTestInstance,
  type ReactTestRenderer,
} from 'react-test-renderer';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { register } from '../register.tsx';
import { TONE_FAILED_CAPTION } from './earText.ts';
import {
  A3,
  deferred,
  fakeHost,
  NOTE_VOICE,
  OK,
  type SavedData,
} from './tuneByEar.test-helper.tsx';
import type { TuneByEarScreenProps } from './TuneByEarScreen.tsx';

(
  globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

interface PanConfig {
  readonly onActivate: (event: unknown) => void;
  readonly onUpdate: (event: { readonly translationX: number }) => void;
  readonly onDeactivate: (event: { readonly canceled: boolean }) => void;
}

const pan = vi.hoisted((): { config: unknown } => ({ config: null }));
const hops = vi.hoisted(() => ({ count: 0 }));

vi.mock('react-native-gesture-handler', async (original) => ({
  ...(await original<Record<string, unknown>>()),
  usePanGesture: (config: Partial<PanConfig>) => {
    if (config.onActivate !== undefined) pan.config = config;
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

const FIFTH = 7;
const GUITAR = 6;
const OLDER_SUMMARY = 'A3 · root';
const ENGINE_REFUSED = 1;
const STRIP_WIDTH = 400;
const SHARP_OFFSET_RNG = 0.15;
const OFFSET_AT_15 = 23;
const IN_BAND_DRAG = -80;
const INSETS = { top: 0, bottom: 0 };

function tick(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

function textOf(node: ReactTestInstance | string): string {
  if (typeof node === 'string') return node;
  return node.children.map(textOf).join('');
}

let mounted: ReactTestRenderer | undefined;

interface MountOptions {
  readonly withDrone?: boolean;
  readonly droneAtRegister?: boolean;
  readonly props?: Partial<TuneByEarScreenProps>;
  readonly withoutVoicing?: boolean;
  readonly saved?: SavedData;
}

async function mount({
  withDrone = true,
  droneAtRegister = withDrone,
  props = {},
  withoutVoicing = false,
  saved,
}: MountOptions = {}) {
  const fakes = fakeHost(droneAtRegister, saved);
  if (withoutVoicing) {
    Reflect.deleteProperty(fakes.drone, 'useVoicing');
    Reflect.set(fakes.drone, 'useSummary', () => OLDER_SUMMARY);
  }
  const plugin = register(fakes.host);
  fakes.switchDrone(withDrone);
  const route = plugin.routes[0];
  if (route === undefined) throw new Error('no route');
  const screen = route.screen as ComponentType<TuneByEarScreenProps>;
  let renderer: ReactTestRenderer | undefined;
  await act(async () => {
    renderer = create(
      <ThemeProvider mode="dark">
        <SheetHost topInset={0}>
          {createElement(screen, { insets: INSETS, ...props })}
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
    drone: withDrone ? fakes.drone : undefined,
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

async function answerInBand() {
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

function unmountScreen() {
  const done = mounted;
  if (done !== undefined)
    act(() => {
      done.unmount();
    });
  mounted = undefined;
}

afterEach(() => {
  unmountScreen();
  vi.restoreAllMocks();
});

describe('the drone row', () => {
  it('names the voicing, the shared instrument and the state', async () => {
    const screen = await mount();
    expect(screen.has('Root · Piano · off')).toBe(true);
  });

  it('falls back to the summary of a drone with no voicing read', async () => {
    const screen = await mount({ withoutVoicing: true });
    expect(screen.has('A3 · root · Piano · off')).toBe(true);
  });

  it('follows an instrument picked in another tool', async () => {
    const screen = await mount();
    await act(async () => {
      screen.tone.instrument.set(GUITAR);
      await tick();
    });
    expect(screen.has('Root · Guitar · off')).toBe(true);
    await screen.press('Play drone');
    expect(screen.has('Root · Guitar · playing')).toBe(true);
  });
});

describe('Tune by ear', () => {
  it('shows the idle target with Flatter and Sharper off', async () => {
    const screen = await mount();
    expect(screen.has('E4')).toBe(true);
    expect(screen.has('Target · 5th above A3')).toBe(true);
    expect(screen.has('Pure, +2.0 ¢ from equal · 3 in a row')).toBe(true);
    expect(
      screen.has('Plays the drone, then a detuned tone. No microphone.'),
    ).toBe(true);
    expect(disabled(screen.byLabel('Flatter, 1 cent'))).toBe(true);
    expect(disabled(screen.byLabel('Sharper, 1 cent'))).toBe(true);
  });

  it('sets the note voice to a single root before it starts', async () => {
    const screen = await mount();
    await screen.press('Start');
    expect(screen.tone.setVoicing).toHaveBeenCalledWith(
      NOTE_VOICE,
      screen.tone.constants.voicings.root,
    );
    const [voiced] = screen.tone.setVoicing.mock.invocationCallOrder;
    const [started] = screen.tone.start.mock.invocationCallOrder;
    expect(voiced).toBeLessThan(started ?? 0);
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
    await answerInBand();
    await screen.press('Next');
    await answerInBand();
    await screen.press('Next');
    expect(screen.byLabel('±15 ¢, current band')).toBeDefined();
    await answerInBand();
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
    await answerInBand();
    await screen.press('Next');
    await answerInBand();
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
    await answerInBand();
    await screen.press('Next');
    await answerInBand();
    await screen.press('Next');
    await screen.press('Check');
    await screen.press('Stop');
    expect(screen.has('Session done')).toBe(true);
    expect(screen.has('67%')).toBe(true);
    expect(screen.has('in band · 2 of 3 answers')).toBe(true);
    expect(screen.has('Stopped')).toBe(true);
    expect(screen.history().getState().history).toMatchObject([
      { mode: 'tuneByEar', answered: 3, inBandCount: 2, score: 160 },
    ]);
    expect(screen.tuner.start).not.toHaveBeenCalled();
  });

  it('reads the best from a session saved before a restart', async () => {
    const first = await mount();
    await first.press('Start');
    first.layout();
    await answerInBand();
    await first.press('Next');
    await answerInBand();
    await first.press('Next');
    await first.press('Check');
    await first.press('Stop');
    unmountScreen();
    const screen = await mount({ saved: first.saved });
    await screen.press('Start');
    await screen.press('Check');
    await screen.press('Stop');
    expect(screen.has('in band · 0 of 1 answers')).toBe(true);
    expect(
      screen.has(
        'Saved on this phone. 67% of answers in band is your best by ear for this target.',
      ),
    ).toBe(true);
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

  it('confirms an answer in band and rejects one out of band', async () => {
    const screen = await mount();
    await screen.press('Start');
    screen.layout();
    await answerInBand();
    expect(screen.haptics.confirm).toHaveBeenCalledOnce();
    expect(screen.haptics.reject).not.toHaveBeenCalled();
    await screen.press('Next');
    await screen.press('Check');
    expect(screen.haptics.reject).toHaveBeenCalledOnce();
    expect(screen.haptics.confirm).toHaveBeenCalledOnce();
  });

  it('records an answered session when the screen closes', async () => {
    const screen = await mount();
    await screen.press('Start');
    screen.layout();
    await answerInBand();
    unmountScreen();
    expect(screen.history().getState().history).toMatchObject([
      { mode: 'tuneByEar', answered: 1, inBandCount: 1 },
    ]);
  });

  it('stays stopped when Stop lands while Next is starting the tone', async () => {
    const screen = await mount();
    await screen.press('Start');
    screen.layout();
    await answerInBand();
    const pending = deferred<number>();
    screen.tone.start.mockImplementationOnce(() => pending.promise);
    await screen.press('Next');
    await screen.press('Stop');
    const stopsBefore = screen.tone.stop.mock.calls.length;
    await act(async () => {
      pending.resolve(OK);
      await tick();
    });
    expect(screen.has('Listen · let go to answer')).toBe(false);
    expect(screen.has('Session done')).toBe(true);
    expect(screen.tone.stop.mock.calls.length).toBe(stopsBefore + 1);
    expect(screen.history().getState().history).toHaveLength(1);
  });

  it('starts once when Start is pressed twice', async () => {
    const screen = await mount();
    const pending = deferred<number>();
    screen.tone.start.mockImplementationOnce(() => pending.promise);
    await screen.press('Start');
    await screen.press('Start');
    await act(async () => {
      pending.resolve(OK);
      await tick();
    });
    expect(screen.tone.setNote).toHaveBeenCalledOnce();
    expect(screen.tone.start).toHaveBeenCalledOnce();
    expect(screen.has('Listen · let go to answer')).toBe(true);
  });

  it('stops the drone and says so when the tone cannot start', async () => {
    const screen = await mount();
    screen.tone.start.mockResolvedValueOnce(ENGINE_REFUSED);
    await screen.press('Start');
    expect(screen.has(TONE_FAILED_CAPTION)).toBe(true);
    expect(screen.tone.stop).toHaveBeenCalledWith(NOTE_VOICE);
    expect(screen.drone?.actions.stop).toHaveBeenCalledOnce();
    expect(disabled(screen.byLabel('Start'))).toBe(false);
  });

  it('leaves no tone sounding when the screen closes mid-start', async () => {
    const screen = await mount();
    const pending = deferred<number>();
    screen.tone.setNote.mockImplementationOnce(() => pending.promise);
    await screen.press('Start');
    unmountScreen();
    await act(async () => {
      pending.resolve(OK);
      await tick();
    });
    expect(screen.tone.start).not.toHaveBeenCalled();
    expect(screen.drone?.actions.stop).toHaveBeenCalledOnce();
  });

  it('stops the tone it started after the screen closed', async () => {
    const screen = await mount();
    const pending = deferred<number>();
    screen.tone.start.mockImplementationOnce(() => pending.promise);
    await screen.press('Start');
    unmountScreen();
    const stopsBefore = screen.tone.stop.mock.calls.length;
    await act(async () => {
      pending.resolve(OK);
      await tick();
    });
    expect(screen.tone.stop.mock.calls.length).toBe(stopsBefore + 1);
  });

  it('stops the drone it started when the session ends or the screen closes', async () => {
    const screen = await mount();
    await screen.press('Start');
    await screen.press('Check');
    await screen.press('Stop');
    expect(screen.has('Session done')).toBe(true);
    expect(screen.drone?.actions.stop).toHaveBeenCalledOnce();
    await screen.press('Start');
    unmountScreen();
    expect(screen.drone?.actions.stop).toHaveBeenCalledTimes(2);
  });

  it('leaves a drone the user was already playing', async () => {
    const screen = await mount();
    act(() => {
      screen.drone?.actions.play();
    });
    await screen.press('Start');
    await screen.press('Check');
    await screen.press('Stop');
    await screen.press('Start');
    unmountScreen();
    expect(screen.drone?.actions.play).toHaveBeenCalledOnce();
    expect(screen.drone?.actions.stop).not.toHaveBeenCalled();
  });

  it('cannot start without Drone installed', async () => {
    const screen = await mount({ withDrone: false });
    expect(screen.has('Drone is not installed')).toBe(true);
    expect(screen.has('Starts once Drone is installed.')).toBe(true);
    expect(disabled(screen.byLabel('Start'))).toBe(true);
    await screen.press('Start');
    expect(screen.tone.start).not.toHaveBeenCalled();
  });

  it('uses a Drone provided after register once the screen opens', async () => {
    const screen = await mount({ droneAtRegister: false });
    expect(screen.has('Drone is not installed')).toBe(false);
    await screen.press('Start');
    expect(screen.drone?.actions.play).toHaveBeenCalledOnce();
    expect(screen.tone.start).toHaveBeenCalledWith(NOTE_VOICE);
  });

  it('shows Drone missing when it is switched off before the screen opens', async () => {
    const screen = await mount({ withDrone: false, droneAtRegister: true });
    expect(screen.has('Drone is not installed')).toBe(true);
    expect(disabled(screen.byLabel('Start'))).toBe(true);
  });

  it('offers Turn on Drone when Drone is switched off', async () => {
    const turnOn = vi.fn();
    const screen = await mount({
      withDrone: false,
      props: { droneAbsence: 'switchedOff', onDroneAction: turnOn },
    });
    expect(screen.has('Drone is off')).toBe(true);
    expect(screen.has('Starts once Drone is on.')).toBe(true);
    await screen.press('Turn on Drone');
    expect(turnOn).toHaveBeenCalledOnce();
  });

  it('switches to Sing or play without opening the mic', async () => {
    const screen = await mount();
    await screen.press('Mode: Tune by ear. Change mode');
    expect(screen.has('Both modes use the same target, drone and bands.')).toBe(
      true,
    );
    await screen.press(
      'Sing or play. The microphone hears you hold the target.',
    );
    expect(screen.store.getState().mode).toBe('singOrPlay');
    expect(screen.byLabel('Mode: Sing or play. Change mode')).toBeDefined();
    expect(screen.tuner.start).not.toHaveBeenCalled();
  });
});
