import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { INITIAL_STATE } from '../context.ts';
import { NOW } from '../logic/history.test-helper.ts';
import { AUTO_ADVANCE_MS, type Intro } from '../logic/settings.ts';
import {
  flush,
  mount,
  NOTE_VOICE,
  OK,
  unmountScreen,
  VOICINGS,
} from './earTrainer.test-helper.tsx';
import {
  AFTER_CADENCE_MS,
  AFTER_INTRO_MS,
  CADENCE_STEP_MS,
  DRONE_LEAD_MS,
  INTRO_NOTE_MS,
  INTRO_STEP_MS,
  introEndMs,
  NOTE_MS,
} from './sounds.ts';

(
  globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const PICK_FIFTH = 0.6;
const FIFTH = 7;
const FOURTH = 5;
const RIGHT_LABEL = '5, E';
const ONE_TO_SIX = [1, 2, 3, 4, 5, 6] as const;
const DEGREES_UP = [0, 2, 4, 5, 7, 9, 0];
const CADENCE = [0, 5, 7, 0];
const ALL_DEGREE_STEPS = 8;
const PLAYED_BEFORE_SKIP = 2;
const NATIVE_STALL_MS = 1500;
const LAST_INTRO_TO_QUESTION_MS = INTRO_STEP_MS + AFTER_INTRO_MS;
const CADENCE_THEN_QUESTION_MS =
  CADENCE.length * CADENCE_STEP_MS + AFTER_CADENCE_MS;

type Screen = Awaited<ReturnType<typeof mount>>;

function withIntro(intro: Intro, more: object = {}) {
  return {
    state: {
      settings: {
        ...INITIAL_STATE.settings,
        degrees: ONE_TO_SIX,
        intro,
        ...more,
      },
    },
  };
}

function stepAt(step: number): number {
  return DRONE_LEAD_MS + step * INTRO_STEP_MS;
}

function sounding(screen: Screen): string[] {
  return ['1, A', '2, B', '3, C♯', '4, D', '5, E', '6, F♯', '7, G♯'].filter(
    (label) => screen.mark(label) === 'sounding',
  );
}

function stallOnPlay(screen: Screen, stalledCall: number): number[] {
  const soundedAt: number[] = [];
  let native = Promise.resolve();
  let calls = 0;
  screen.tone.play.mockImplementation(() => {
    const stall = calls++ === stalledCall ? NATIVE_STALL_MS : 0;
    native = native.then(() =>
      stall === 0
        ? undefined
        : new Promise<void>((resolve) => {
            setTimeout(resolve, stall);
          }),
    );
    return native.then(() => {
      soundedAt.push(Date.now());
      return OK;
    });
  });
  return soundedAt;
}

function checked(screen: Screen, label: string): boolean {
  const state = screen.byLabel(label).props.accessibilityState as {
    checked?: boolean;
  };
  return state.checked === true;
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] });
  vi.setSystemTime(NOW);
  vi.spyOn(Math, 'random').mockReturnValue(PICK_FIFTH);
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
});

afterEach(() => {
  unmountScreen();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('Ear trainer session intro', () => {
  it('plays the Degrees intro over the drone, ticking off each step, then question 1', async () => {
    const screen = await mount(withIntro('degrees'));
    await screen.press('Start');
    expect(screen.has('Hear the key')).toBe(true);
    expect(screen.has('INTRO · DEGREES 1–6, THEN 1')).toBe(true);
    expect(screen.has('Drone on A3 · Piano · degrees 1–6 · intro')).toBe(true);
    expect(screen.disabled('Hear again')).toBe(true);
    expect(screen.byLabel('Skip intro')).toBeDefined();
    await flush(stepAt(2));
    expect(sounding(screen)).toEqual(['3, C♯']);
    expect(INTRO_NOTE_MS).toBeLessThan(INTRO_STEP_MS);
    expect(screen.tone.play).toHaveBeenLastCalledWith(
      NOTE_VOICE,
      INTRO_NOTE_MS,
    );
    expect(screen.byLabel('1, played')).toBeDefined();
    expect(screen.byLabel('2, played')).toBeDefined();
    expect(screen.byLabel('3, sounding')).toBeDefined();
    expect(screen.byLabel('4, ahead')).toBeDefined();
    expect(screen.disabled('3, C♯')).toBe(true);
    const lastNoteEnds = stepAt(DEGREES_UP.length - 1) + INTRO_NOTE_MS;
    await flush(lastNoteEnds - 1 - stepAt(2));
    expect(sounding(screen)).toEqual(['1, A']);
    await flush(1);
    expect(sounding(screen)).toEqual([]);
    expect(screen.byLabel('1, played')).toBeDefined();
    await flush(introEndMs(DRONE_LEAD_MS, DEGREES_UP.length) - lastNoteEnds);
    expect(screen.has('QUESTION 1 · LISTEN')).toBe(true);
    expect(screen.intervals()).toEqual([...DEGREES_UP, FOURTH]);
    expect(sounding(screen)).toEqual([]);
    expect(screen.disabled('Hear again')).toBe(false);
    expect(screen.disabled('3, C♯')).toBe(false);
  });

  it('keeps the full gap before the question when the native thread stalls on the last intro note', async () => {
    const screen = await mount(withIntro('degrees'));
    const lastIntro = DEGREES_UP.length - 1;
    const soundedAt = stallOnPlay(screen, lastIntro);
    await screen.press('Start');
    const start = Date.now();
    await flush(
      introEndMs(DRONE_LEAD_MS, DEGREES_UP.length) + NATIVE_STALL_MS + NOTE_MS,
    );
    expect(soundedAt).toHaveLength(DEGREES_UP.length + 1);
    const [lastIntroAt = start, questionAt = start] =
      soundedAt.slice(lastIntro);
    expect(lastIntroAt - start).toBe(stepAt(lastIntro) + NATIVE_STALL_MS);
    expect(questionAt - lastIntroAt).toBe(LAST_INTRO_TO_QUESTION_MS);
  });

  it('keeps the intro on screen until a stalled intro has finished', async () => {
    const screen = await mount(withIntro('degrees'));
    stallOnPlay(screen, DEGREES_UP.length - 1);
    await screen.press('Start');
    await flush(
      introEndMs(DRONE_LEAD_MS, DEGREES_UP.length) + NATIVE_STALL_MS - 1,
    );
    expect(screen.has('Hear the key')).toBe(true);
    await flush(1);
    expect(screen.has('QUESTION 1 · LISTEN')).toBe(true);
  });

  it('drops the rest of the intro when it is skipped while an intro note is stalled', async () => {
    const screen = await mount(withIntro('degrees'));
    stallOnPlay(screen, 0);
    await screen.press('Start');
    await flush(stepAt(0));
    await screen.press('Skip intro');
    await flush(introEndMs(DRONE_LEAD_MS, DEGREES_UP.length) + NATIVE_STALL_MS);
    expect(screen.intervals()).toEqual([DEGREES_UP[0], FOURTH]);
  });

  it('ignores pad taps during the intro and still plays the question', async () => {
    const screen = await mount(withIntro('degrees'));
    await screen.press('Start');
    await flush(stepAt(1));
    const heard = screen.intervals().length;
    await screen.press('3, C♯');
    expect(screen.intervals()).toHaveLength(heard);
    expect(screen.haptics.confirm).not.toHaveBeenCalled();
    expect(screen.haptics.reject).not.toHaveBeenCalled();
    await flush(introEndMs(DRONE_LEAD_MS, DEGREES_UP.length) - stepAt(1));
    expect(screen.has('QUESTION 1 · LISTEN')).toBe(true);
    expect(screen.has('0 of 0')).toBe(true);
    expect(screen.intervals()).toEqual([...DEGREES_UP, FOURTH]);
  });

  it('plays and records nothing more once the screen closes during the intro', async () => {
    const screen = await mount(withIntro('degrees'));
    await screen.press('Start');
    await flush(stepAt(1));
    const plays = screen.tone.play.mock.calls.length;
    unmountScreen();
    expect(vi.getTimerCount()).toBe(0);
    await flush(introEndMs(DRONE_LEAD_MS, DEGREES_UP.length) + NOTE_MS);
    expect(screen.tone.play.mock.calls.length).toBe(plays);
    expect(screen.drone?.stop).toHaveBeenCalledOnce();
    expect(screen.store.getState().history).toEqual([]);
  });

  it('plays only the root for Root, then question 1', async () => {
    const screen = await mount(withIntro('root'));
    await screen.press('Start');
    expect(screen.has('INTRO · ROOT')).toBe(true);
    await flush(stepAt(0));
    expect(sounding(screen)).toEqual(['1, A']);
    expect(() => screen.byLabel('1, sounding')).toThrow();
    await flush(introEndMs(DRONE_LEAD_MS, 1) - stepAt(0));
    expect(screen.intervals()).toEqual([0, FOURTH]);
  });

  it('plays I–IV–V–I in the current key for Cadence, lighting each chord', async () => {
    const screen = await mount(withIntro('cadence'));
    await screen.press('Start');
    expect(screen.has('INTRO · CADENCE I–IV–V–I')).toBe(true);
    await flush(stepAt(1));
    expect(sounding(screen)).toEqual(['1, A', '4, D', '6, F♯']);
    expect(screen.byLabel('IV, sounding')).toBeDefined();
    await flush(introEndMs(DRONE_LEAD_MS, CADENCE.length) - stepAt(1));
    expect(screen.intervals()).toEqual([...CADENCE, FOURTH]);
    expect(screen.voicings()).toEqual([
      VOICINGS.major,
      VOICINGS.major,
      VOICINGS.major,
      VOICINGS.major,
      VOICINGS.root,
    ]);
  });

  it('offers Degrees by default and turns Cadence off under the Cadence reference', async () => {
    const screen = await mount({ withDrone: false });
    await screen.press('Exercise: A major · notes. Change exercise');
    expect(checked(screen, 'Session intro Degrees')).toBe(true);
    expect(screen.disabled('Session intro Cadence')).toBe(true);
    expect(
      screen.has(
        'Cadence is off while the reference is Cadence: each question already starts with one.',
      ),
    ).toBe(true);
    await screen.press('Session intro Root');
    expect(screen.store.getState().settings.intro).toBe('root');
  });

  it('spells out the Degrees intro in the sheet and saves a picked intro', async () => {
    const screen = await mount(withIntro('degrees'));
    await screen.press('Exercise: A major · notes. Change exercise');
    expect(screen.disabled('Session intro Cadence')).toBe(false);
    expect(screen.has('Degrees 1 2 3 4 5 6 up the scale, then the root.')).toBe(
      true,
    );
    await screen.press('Session intro Cadence');
    expect(screen.store.getState().settings.intro).toBe('cadence');
    expect(screen.has('I–IV–V–I in A major, then the first question.')).toBe(
      true,
    );
  });

  it('plays a saved Cadence intro as Degrees under the Cadence reference', async () => {
    const screen = await mount(withIntro('cadence', { reference: 'cadence' }));
    await screen.press('Start');
    expect(screen.has('INTRO · DEGREES 1–6, THEN 1')).toBe(true);
  });

  it('skips the rest of the intro straight to question 1', async () => {
    const screen = await mount(withIntro('degrees'));
    await screen.press('Start');
    await flush(stepAt(PLAYED_BEFORE_SKIP - 1));
    await screen.press('Skip intro');
    expect(screen.has('QUESTION 1 · LISTEN')).toBe(true);
    expect(screen.has('Hear the key')).toBe(false);
    expect(sounding(screen)).toEqual([]);
    await flush(introEndMs(DRONE_LEAD_MS, DEGREES_UP.length) + NOTE_MS);
    expect(screen.intervals()).toEqual([
      ...DEGREES_UP.slice(0, PLAYED_BEFORE_SKIP),
      FOURTH,
    ]);
  });

  it('plays the intro again, then the current question, and the streak stands', async () => {
    const screen = await mount();
    await screen.press('Start');
    await screen.press('Skip intro');
    await flush(DRONE_LEAD_MS);
    await screen.press(RIGHT_LABEL);
    expect(screen.has('1 · best 1')).toBe(true);
    await flush(AUTO_ADVANCE_MS);
    expect(screen.has('QUESTION 2 · LISTEN')).toBe(true);
    const before = screen.intervals().length;
    await screen.press('Play intro again');
    expect(screen.has('Hear the key')).toBe(true);
    expect(screen.has('INTRO · DEGREES 1–7, THEN 1')).toBe(true);
    await flush(introEndMs(0, ALL_DEGREE_STEPS));
    expect(screen.has('QUESTION 2 · LISTEN')).toBe(true);
    expect(screen.intervals().slice(before)).toEqual([
      0,
      2,
      4,
      5,
      7,
      9,
      11,
      0,
      FIFTH,
    ]);
    expect(screen.has('1 · best 1')).toBe(true);
    expect(screen.has('1 of 1')).toBe(true);
    await screen.press(RIGHT_LABEL);
    expect(screen.has('2 · best 2')).toBe(true);
  });

  it('plays the intro again, then the cadence and the question, under the Cadence reference', async () => {
    const screen = await mount(withIntro('degrees', { reference: 'cadence' }));
    await screen.press('Start');
    await screen.press('Skip intro');
    await flush(CADENCE_THEN_QUESTION_MS);
    expect(screen.has('QUESTION 1 · LISTEN')).toBe(true);
    const before = screen.intervals().length;
    await screen.press('Play intro again');
    expect(screen.has('INTRO · DEGREES 1–6, THEN 1')).toBe(true);
    await flush(introEndMs(0, DEGREES_UP.length) + CADENCE_THEN_QUESTION_MS);
    expect(screen.intervals().slice(before)).toEqual([
      ...DEGREES_UP,
      ...CADENCE,
      FOURTH,
    ]);
    expect(screen.has('QUESTION 1 · LISTEN')).toBe(true);
  });
});
