/* eslint-disable @typescript-eslint/no-deprecated */
import { SheetHost, ThemeProvider } from '@kitbag/core-design';
import { act, createElement, type ComponentType } from 'react';
import * as reanimated from 'react-native-reanimated';
import {
  create,
  type ReactTestInstance,
  type ReactTestRenderer,
} from 'react-test-renderer';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { register } from '../register.tsx';
import {
  A3,
  fakeHost,
  MIC_DENIED,
  PURE_FIFTH_CENTS_FROM_EQUAL,
} from './tuneByEar.test-helper.tsx';
import type { TuneByEarScreenProps } from './TuneByEarScreen.tsx';

(
  globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

interface FrameDriver {
  readonly runFrame: () => void;
  readonly skipTime: (ms: number) => void;
  readonly animatedStyleOf: (style: unknown) => Record<string, unknown>;
  readonly animatedPropsOf: (node: ReactTestInstance) => {
    text?: unknown;
    accessibilityLabel?: unknown;
    accessibilityValue?: { now?: number };
  };
  readonly jsHops: { count: number };
  readonly FRAME_MS: number;
}

const driver = reanimated as unknown as FrameDriver;
const MS_PER_SECOND = 1000;
const FIFTH = 7;
const INSETS = { top: 0, bottom: 0 };
const IN_BAND = PURE_FIFTH_CENTS_FROM_EQUAL + 3;
const SHARP = PURE_FIFTH_CENTS_FROM_EQUAL + 22;
const FLAT = PURE_FIFTH_CENTS_FROM_EQUAL - 19;
const HOLD_SECONDS = 3;
const TWO_MINUTES = 120;
const PAST_THE_HOLD = 1.1;
const WOBBLE_SECONDS = 0.1;
const LONG_EXIT_SECONDS = 0.2;
const START_BAND = 15;
const NEAR_THE_EDGES = [
  PURE_FIFTH_CENTS_FROM_EQUAL + START_BAND - 1,
  PURE_FIFTH_CENTS_FROM_EQUAL + START_BAND + 1,
  PURE_FIFTH_CENTS_FROM_EQUAL - START_BAND + 1,
  PURE_FIFTH_CENTS_FROM_EQUAL - START_BAND - 1,
];
const STEADY_HOPS = 2;
const HALF_A_SECOND = 0.5;
const TEN_MINUTES_MS = 600_000;
const B_PITCH_CLASS = 11;
const B3 = 59;
const PERCENT = 100;
const SPEAKER_TITLE = 'Headphones work best';
const NO_SOUND_TEXT =
  "Can't hear anything. Hold the phone closer to the instrument.";
const BRIEF_SECONDS = 0.1;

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
  readonly props?: Partial<TuneByEarScreenProps>;
}

async function mount({ withDrone = true, props = {} }: MountOptions = {}) {
  const fakes = fakeHost(withDrone);
  const plugin = register(fakes.host);
  const store = fakes.stores[0];
  if (store === undefined) throw new Error('no store');
  store.setState({ mode: 'singOrPlay' });
  const screen = plugin.screens.trainer as ComponentType<TuneByEarScreenProps>;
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
  const animated = () =>
    hosts().filter((node) => node.props.animatedProps !== undefined);
  const live = () =>
    animated()
      .map((node) => driver.animatedPropsOf(node).text)
      .filter((text) => text !== undefined)
      .map(String);
  const spoken = () => {
    const readout = animated().find(
      (node) => node.props.accessibilityLiveRegion === 'polite',
    );
    if (readout === undefined) throw new Error('no live readout');
    return String(driver.animatedPropsOf(readout).accessibilityLabel);
  };
  const holdBar = () => {
    const bar = animated().find(
      (node) => node.props.accessibilityRole === 'progressbar',
    );
    if (bar === undefined) throw new Error('no live hold bar');
    const fill = bar.findAll(
      (node) => node !== bar && String(node.type) === 'Animated.View',
    )[0];
    return {
      now: driver.animatedPropsOf(bar).accessibilityValue?.now,
      width:
        fill === undefined
          ? undefined
          : driver.animatedStyleOf(fill.props.style).width,
    };
  };
  const find = (label: string) =>
    hosts().find((node) => node.props.accessibilityLabel === label);
  const byLabel = (label: string): ReactTestInstance => {
    const found = find(label);
    if (found === undefined) throw new Error(`no control labelled "${label}"`);
    return found;
  };
  const press = async (label: string) => {
    await act(async () => {
      (byLabel(label).props.onPress as () => void)();
      await tick();
    });
  };
  const route = (onSpeaker: boolean) => {
    act(() => {
      fakes.setSpeaker(onSpeaker);
    });
  };
  const hearNothing = (silent: boolean) => {
    fakes.pitch.noSound = silent;
  };
  const sing = (cents: number | null) => {
    fakes.pitch.heard = cents !== null;
    fakes.pitch.cents = cents ?? 0;
  };
  const frames = (seconds: number) => {
    const count = Math.round((seconds * MS_PER_SECOND) / driver.FRAME_MS);
    act(() => {
      for (let frame = 0; frame < count; frame++) driver.runFrame();
    });
  };
  const swing = (cents: readonly number[], seconds: number) => {
    const count = Math.round((seconds * MS_PER_SECOND) / driver.FRAME_MS);
    act(() => {
      for (let frame = 0; frame < count; frame++) {
        sing(cents[frame % cents.length] ?? null);
        driver.runFrame();
      }
    });
  };
  return {
    ...fakes,
    store,
    texts,
    has: (text: string) => texts().includes(text),
    live,
    spoken,
    holdBar,
    swing,
    find,
    byLabel,
    press,
    route,
    hearNothing,
    sing,
    frames,
  };
}

function disabled(node: ReactTestInstance): boolean {
  return (
    (node.props.accessibilityState as { disabled?: boolean }).disabled === true
  );
}

function unmountScreen() {
  const done = mounted;
  if (done !== undefined)
    act(() => {
      done.unmount();
    });
  mounted = undefined;
}

beforeEach(() => {
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
});

afterEach(() => {
  unmountScreen();
  vi.restoreAllMocks();
});

describe('Sing or play', () => {
  it('shows the target and the start band before anything is heard', async () => {
    const screen = await mount();
    expect(screen.byLabel('Mode: Sing or play. Change mode')).toBeDefined();
    expect(screen.has('Target · 5th above A3')).toBe(true);
    expect(screen.has('Pure, +2.0 ¢ from equal · hold 3 s')).toBe(true);
    expect(screen.has('Starts the drone, then listens.')).toBe(true);
    expect(screen.byLabel('±15 ¢, current band')).toBeDefined();
    expect(screen.has('0.0 of 3 s')).toBe(true);
    expect(screen.tuner.start).not.toHaveBeenCalled();
  });

  it('asks for the mic on Start, aims the tuner at the target and plays the drone', async () => {
    const screen = await mount();
    await screen.press('Start');
    expect(screen.tuner.start).toHaveBeenCalledOnce();
    expect(screen.tuner.setTargetNote).toHaveBeenCalledWith(A3 + FIFTH);
    expect(screen.drone.actions.play).toHaveBeenCalledOnce();
    expect(screen.find('Stop')).toBeDefined();
    expect(screen.live()).toContain('Play E4');
    expect(screen.has('Headphones work best')).toBe(true);
  });

  it('hides the speaker warning on Got it and never blocks Start with it', async () => {
    const screen = await mount();
    await screen.press('Start');
    await screen.press('Got it');
    expect(screen.has('Headphones work best')).toBe(false);
    await screen.press('Stop');
    expect(disabled(screen.byLabel('Start'))).toBe(false);
  });

  it('shows the speaker warning only while the phone speaker is the output', async () => {
    const screen = await mount();
    await screen.press('Start');
    expect(screen.has(SPEAKER_TITLE)).toBe(true);
    screen.route(false);
    expect(screen.has(SPEAKER_TITLE)).toBe(false);
    screen.route(true);
    expect(screen.has(SPEAKER_TITLE)).toBe(true);
  });

  it('never shows the speaker warning on headphones', async () => {
    const screen = await mount();
    screen.route(false);
    await screen.press('Start');
    expect(screen.find('Stop')).toBeDefined();
    expect(screen.has(SPEAKER_TITLE)).toBe(false);
  });

  it('starts on the phone speaker without waiting on the warning', async () => {
    const screen = await mount();
    expect(disabled(screen.byLabel('Start'))).toBe(false);
    await screen.press('Start');
    expect(screen.tuner.start).toHaveBeenCalledOnce();
    expect(screen.has(SPEAKER_TITLE)).toBe(true);
    expect(screen.find('Stop')).toBeDefined();
  });

  it('shows the Can’t hear anything card once the tuner hears nothing, and clears it when a note returns', async () => {
    const screen = await mount();
    await screen.press('Start');
    screen.frames(BRIEF_SECONDS);
    expect(screen.has(NO_SOUND_TEXT)).toBe(false);
    screen.hearNothing(true);
    screen.frames(BRIEF_SECONDS);
    expect(screen.has(NO_SOUND_TEXT)).toBe(true);
    screen.hearNothing(false);
    screen.sing(IN_BAND);
    screen.frames(BRIEF_SECONDS);
    expect(screen.has(NO_SOUND_TEXT)).toBe(false);
  });

  it('drops the Can’t hear anything card on Stop', async () => {
    const screen = await mount();
    await screen.press('Start');
    screen.hearNothing(true);
    screen.frames(BRIEF_SECONDS);
    await screen.press('Stop');
    expect(screen.has(NO_SOUND_TEXT)).toBe(false);
  });

  it('shows the mic card when the mic is denied and keeps the drone off', async () => {
    const screen = await mount();
    screen.tuner.start.mockResolvedValueOnce(MIC_DENIED);
    await screen.press('Start');
    expect(screen.has('Microphone needed')).toBe(true);
    expect(screen.has('You can still play the drone from the row above.')).toBe(
      true,
    );
    expect(disabled(screen.byLabel('Start'))).toBe(true);
    expect(screen.drone.actions.play).not.toHaveBeenCalled();
    expect(screen.tuner.stop).not.toHaveBeenCalled();
    await screen.press('Allow microphone');
    expect(screen.tuner.start).toHaveBeenCalledTimes(2);
    expect(screen.has('Microphone needed')).toBe(false);
    expect(screen.find('Stop')).toBeDefined();
  });

  it('switches to Tune by ear from the mic card', async () => {
    const screen = await mount();
    screen.tuner.start.mockResolvedValueOnce(MIC_DENIED);
    await screen.press('Start');
    await screen.press('Tune by ear');
    expect(screen.store.getState().mode).toBe('tuneByEar');
    expect(screen.byLabel('Mode: Tune by ear. Change mode')).toBeDefined();
  });

  it('counts time in band and tightens the band after the hold', async () => {
    const screen = await mount();
    await screen.press('Start');
    screen.sing(IN_BAND);
    screen.frames(HOLD_SECONDS - 1);
    expect(screen.spoken()).toBe('E4, in band, hold');
    expect(screen.live()).toContain('+3 cents · hold');
    expect(screen.byLabel('±15 ¢, current band')).toBeDefined();
    expect(screen.haptics.confirm).not.toHaveBeenCalled();
    screen.frames(PAST_THE_HOLD);
    expect(screen.byLabel('±15 ¢, passed')).toBeDefined();
    expect(screen.byLabel('±10 ¢, current band')).toBeDefined();
    expect(screen.has('Band now ±10 ¢')).toBe(true);
    expect(
      screen.has('You held ±15 ¢ for 3 s. Same target, tighter band.'),
    ).toBe(true);
    expect(screen.haptics.confirm).toHaveBeenCalledOnce();
  });

  it('reads sharp and flat out of band and restarts the hold', async () => {
    const screen = await mount();
    await screen.press('Start');
    screen.sing(IN_BAND);
    screen.frames(1);
    screen.sing(SHARP);
    screen.frames(1);
    expect(screen.spoken()).toBe('E4, sharp, tune down');
    expect(screen.live()).toEqual(
      expect.arrayContaining([
        '+22 cents · tune down',
        'Hold · starts again in band',
        '0.0 of 3 s',
      ]),
    );
    screen.sing(FLAT);
    screen.frames(1);
    expect(screen.spoken()).toBe('E4, flat, tune up');
    expect(screen.live()).toContain('−19 cents · tune up');
    expect(screen.byLabel('±15 ¢, current band')).toBeDefined();
  });

  it('runs the needle and readout without a JS hop per frame', async () => {
    const screen = await mount();
    await screen.press('Start');
    screen.sing(IN_BAND);
    screen.frames(1);
    const before = driver.jsHops.count;
    const steady = 0.5;
    screen.frames(steady);
    expect(driver.jsHops.count - before).toBeLessThanOrEqual(STEADY_HOPS);
  });

  it('crosses the band edges every frame without a JS hop per crossing', async () => {
    const screen = await mount();
    await screen.press('Start');
    screen.sing(IN_BAND);
    screen.frames(1);
    const before = driver.jsHops.count;
    screen.swing(NEAR_THE_EDGES, HALF_A_SECOND);
    expect(driver.jsHops.count - before).toBeLessThanOrEqual(STEADY_HOPS);
  });

  it('keeps the hold through a wobble under 150 ms and resets it past that', async () => {
    const screen = await mount();
    await screen.press('Start');
    screen.sing(IN_BAND);
    screen.frames(HOLD_SECONDS / 2);
    const held = screen.holdBar().now ?? 0;
    screen.sing(SHARP);
    screen.frames(WOBBLE_SECONDS);
    screen.sing(IN_BAND);
    screen.frames(driver.FRAME_MS / MS_PER_SECOND);
    const oneFramePercent =
      (driver.FRAME_MS / MS_PER_SECOND / HOLD_SECONDS) * PERCENT;
    const drift = Math.abs(
      (screen.holdBar().now ?? 0) - held - oneFramePercent,
    );
    expect(drift).toBeLessThanOrEqual(1);
    screen.sing(SHARP);
    screen.frames(LONG_EXIT_SECONDS);
    expect(screen.holdBar().now).toBe(0);
  });

  it('fills the hold bar and gives it a value from the frame', async () => {
    const screen = await mount();
    await screen.press('Start');
    screen.sing(IN_BAND);
    screen.frames(HOLD_SECONDS / 2);
    const { now, width } = screen.holdBar();
    expect(now).toBeGreaterThan(0);
    expect(now).toBeLessThan(PERCENT);
    expect(Math.round(Number.parseFloat(String(width)))).toBe(now);
  });

  it('does not count a stalled frame gap toward the session or the hold', async () => {
    const screen = await mount();
    act(() => {
      screen.store.setState((s) => ({ hold: { ...s.hold, limit: 2 } }));
    });
    await screen.press('Start');
    screen.sing(IN_BAND);
    screen.frames(1);
    await act(async () => {
      driver.skipTime(TEN_MINUTES_MS);
      driver.runFrame();
      await tick();
    });
    screen.frames(1);
    expect(screen.has('Session done')).toBe(false);
    expect(screen.byLabel('±15 ¢, current band')).toBeDefined();
    expect(screen.haptics.confirm).not.toHaveBeenCalled();
  });

  it('re-aims at the new root mid-session and keeps each part under the target it was held against', async () => {
    const screen = await mount();
    await screen.press('Start');
    screen.sing(IN_BAND);
    screen.frames(1);
    await act(async () => {
      screen.drone.actions.setRoot(B_PITCH_CLASS);
      await tick();
    });
    expect(screen.tuner.setTargetNote).toHaveBeenLastCalledWith(B3 + FIFTH);
    expect(screen.history().getState().history).toMatchObject([
      { target: { rootMidi: A3, intervalIndex: FIFTH } },
    ]);
    screen.sing(null);
    screen.frames(1);
    expect(screen.live()).toContain('Play F♯4');
    await screen.press('Stop');
    expect(screen.history().getState().history).toMatchObject([
      { target: { rootMidi: B3, intervalIndex: FIFTH } },
      { target: { rootMidi: A3, intervalIndex: FIFTH } },
    ]);
  });

  it('sums up time in band on Stop and keeps it on the phone', async () => {
    const screen = await mount();
    await screen.press('Start');
    screen.sing(IN_BAND);
    screen.frames(2);
    screen.sing(null);
    screen.frames(1);
    await screen.press('Stop');
    expect(screen.has('Session done')).toBe(true);
    expect(screen.has('Stopped')).toBe(true);
    expect(screen.has('5th above A3 · E4')).toBe(true);
    expect(screen.tuner.stop).toHaveBeenCalledOnce();
    expect(screen.drone.actions.stop).toHaveBeenCalledOnce();
    const [record] = screen.history().getState().history;
    expect(record).toMatchObject({ mode: 'singOrPlay', bestBand: 15 });
    if (record?.mode !== 'singOrPlay') throw new Error('no hold record');
    expect(record.inBandSeconds).toBeCloseTo(2, 1);
    expect(record.sessionSeconds).toBeCloseTo(3, 1);
  });

  it('ends a 2 minute session by itself', async () => {
    const screen = await mount();
    act(() => {
      screen.store.setState((s) => ({ hold: { ...s.hold, limit: 2 } }));
    });
    await screen.press('Start');
    screen.frames(TWO_MINUTES - 1);
    expect(screen.has('Session done')).toBe(false);
    await act(async () => {
      screen.frames(2);
      await tick();
    });
    expect(screen.has('Session done')).toBe(true);
    expect(screen.tuner.stop).toHaveBeenCalledOnce();
  });

  it('stops the tuner and the drone it started when the screen closes', async () => {
    const screen = await mount();
    await screen.press('Start');
    screen.sing(IN_BAND);
    screen.frames(1);
    unmountScreen();
    expect(screen.tuner.stop).toHaveBeenCalledOnce();
    expect(screen.drone.actions.stop).toHaveBeenCalledOnce();
    expect(screen.history().getState().history).toMatchObject([
      { mode: 'singOrPlay' },
    ]);
  });

  it('leaves a drone that was already playing on at Stop', async () => {
    const screen = await mount();
    act(() => {
      screen.drone.actions.play();
    });
    await screen.press('Start');
    await screen.press('Stop');
    expect(screen.drone.actions.play).toHaveBeenCalledOnce();
    expect(screen.drone.actions.stop).not.toHaveBeenCalled();
  });

  it('cannot start without Drone installed', async () => {
    const screen = await mount({ withDrone: false });
    expect(screen.has('Drone is not installed')).toBe(true);
    expect(screen.has('Starts once Drone is installed.')).toBe(true);
    expect(disabled(screen.byLabel('Start'))).toBe(true);
    await screen.press('Start');
    expect(screen.tuner.start).not.toHaveBeenCalled();
  });
});
