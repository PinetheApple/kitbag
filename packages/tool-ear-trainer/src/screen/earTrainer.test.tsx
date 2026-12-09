import { act } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { INITIAL_STATE } from '../context.ts';
import { daysAgo, NOW, record } from '../logic/history.test-helper.ts';
import { AUTO_ADVANCE_MS } from '../logic/settings.ts';
import {
  A3,
  flush,
  mount,
  NOTE_VOICE,
  unmountScreen,
  VOICINGS,
} from './earTrainer.test-helper.tsx';
import {
  AFTER_CADENCE_MS,
  CADENCE_STEP_MS,
  DRONE_LEAD_MS,
  NOTE_MS,
  REPLAY_GAP_MS,
} from './sounds.ts';

(
  globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const PICK_FIFTH = 0.6;
const PICK_ROOT = 0.05;
const PICK_SECOND = 0.2;
const A_PITCH_CLASS = 9;
const FIFTH = 7;
const FOURTH = 5;
const MAJOR_THIRD = 4;
const SECOND = 2;
const UNISON = 0;
const CADENCE_CHORDS = 4;
const QUESTION_AFTER_CADENCE_MS =
  CADENCE_CHORDS * CADENCE_STEP_MS + AFTER_CADENCE_MS;
const SESSION_QUESTIONS = 20;
const WRONG_ANSWERS = 2;
const LAST_WEEK = { right: 21, asked: 25 };
const DAYS_BEFORE = 3;
const RIGHT_LABEL = '5, E';
const SECOND_LABEL = '2, B';
const STRINGS = 7;
const GUITAR = 6;
const INSTRUMENT_HINT =
  'Shared with Drone and the Intonation trainer. Tap one to hear the root.';

function checkedIn(node: { props: Record<string, unknown> }): boolean {
  return (
    (node.props.accessibilityState as { checked?: boolean }).checked === true
  );
}
const WRONG_LABEL = '4, D';

function pick(value: number) {
  vi.spyOn(Math, 'random').mockReturnValue(value);
}

type Screen = Awaited<ReturnType<typeof mount>>;

async function begin(screen: Screen) {
  await screen.press('Start');
  await screen.press('Skip intro');
}

async function startAndListen(screen: Screen) {
  await begin(screen);
  await flush(DRONE_LEAD_MS);
}

async function rightThenRoot(): Promise<Screen> {
  const screen = await mount();
  await startAndListen(screen);
  await screen.press(RIGHT_LABEL);
  pick(PICK_ROOT);
  return screen;
}

function tapFromLastRender(screen: Screen, label: string): () => void {
  return screen.byLabel(label).props.onPress as () => void;
}

function scoredAgainstRoot(screen: Screen, before: number) {
  expect(screen.haptics.reject).toHaveBeenCalledOnce();
  expect(screen.intervals().slice(before)).toEqual([SECOND, UNISON]);
  expect(screen.has('1 of 2')).toBe(true);
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] });
  vi.setSystemTime(NOW);
  pick(PICK_FIFTH);
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
});

afterEach(() => {
  unmountScreen();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('Ear trainer', () => {
  it('shows the idle prompt and lets the pad audition a degree', async () => {
    const screen = await mount();
    expect(screen.has('Name the degree')).toBe(true);
    expect(
      screen.has('A note plays over the drone. Tap its degree in A major.'),
    ).toBe(true);
    expect(screen.has('Plays the drone, the intro, then the first note.')).toBe(
      true,
    );
    expect(screen.has('A major · notes')).toBe(true);
    expect(screen.has('Drone on A3 · Piano · degrees 1–7 · off')).toBe(true);
    expect(screen.has('0 of 0')).toBe(true);
    expect(screen.drone?.setRoot).not.toHaveBeenCalled();
    expect(screen.disabled('Hear again')).toBe(true);
    await screen.press('3, C♯');
    expect(screen.tone.setInterval).toHaveBeenLastCalledWith(
      NOTE_VOICE,
      MAJOR_THIRD,
    );
    expect(screen.tone.play).toHaveBeenCalledWith(NOTE_VOICE, NOTE_MS);
    expect(screen.has('0 of 0')).toBe(true);
    expect(screen.haptics.confirm).not.toHaveBeenCalled();
  });

  it('plays the drone, then the question over it', async () => {
    const screen = await mount();
    await begin(screen);
    expect(screen.drone?.setRoot).toHaveBeenCalledWith(A_PITCH_CLASS);
    expect(screen.drone?.play).toHaveBeenCalledOnce();
    expect(screen.has('QUESTION 1 · LISTEN')).toBe(true);
    expect(screen.has('Which degree?')).toBe(true);
    await flush(DRONE_LEAD_MS - 1);
    expect(screen.tone.play).not.toHaveBeenCalled();
    await flush(1);
    expect(screen.tone.setNote).toHaveBeenCalledWith(NOTE_VOICE, A3);
    expect(screen.tone.setInterval).toHaveBeenCalledWith(NOTE_VOICE, FIFTH);
    expect(screen.tone.setVoicing).toHaveBeenCalledWith(
      NOTE_VOICE,
      VOICINGS.root,
    );
    expect(screen.tone.play).toHaveBeenCalledWith(NOTE_VOICE, NOTE_MS);
    expect(screen.has('Drone on A3 · Piano · degrees 1–7 · playing')).toBe(
      true,
    );
  });

  it('sets no timbre itself: its notes play in the shared instrument', async () => {
    const screen = await mount();
    await startAndListen(screen);
    await screen.press(WRONG_LABEL);
    await flush(NOTE_MS + REPLAY_GAP_MS);
    expect(screen.tone.play).toHaveBeenCalled();
    expect(screen.tone.setTimbre).not.toHaveBeenCalled();
  });

  it('confirms a right answer and asks a new question after a second', async () => {
    const screen = await mount();
    await startAndListen(screen);
    await screen.press(RIGHT_LABEL);
    expect(screen.haptics.confirm).toHaveBeenCalledOnce();
    expect(screen.haptics.reject).not.toHaveBeenCalled();
    expect(screen.has('E · RIGHT')).toBe(true);
    expect(screen.mark(RIGHT_LABEL)).toBe('right');
    expect(screen.has('1 of 1')).toBe(true);
    expect(screen.has('1 · best 1')).toBe(true);
    pick(PICK_ROOT);
    await flush(AUTO_ADVANCE_MS - 1);
    expect(screen.has('E · RIGHT')).toBe(true);
    const before = screen.intervals().length;
    await flush(1);
    expect(screen.has('QUESTION 2 · LISTEN')).toBe(true);
    await flush(NOTE_MS);
    expect(screen.intervals().slice(before)).toEqual([UNISON]);
  });

  it('scores a tap that lands before the screen re-renders the auto-advanced question', async () => {
    const screen = await rightThenRoot();
    const tap = tapFromLastRender(screen, SECOND_LABEL);
    const before = screen.intervals().length;
    act(() => {
      vi.advanceTimersByTime(AUTO_ADVANCE_MS);
      tap();
    });
    await flush(NOTE_MS + REPLAY_GAP_MS);
    scoredAgainstRoot(screen, before);
  });

  it('scores a tap from a stale render after the next question has sounded', async () => {
    const screen = await rightThenRoot();
    const tap = tapFromLastRender(screen, SECOND_LABEL);
    await flush(AUTO_ADVANCE_MS + NOTE_MS);
    const before = screen.intervals().length;
    expect(screen.intervals().at(-1)).toBe(UNISON);
    await act(async () => {
      tap();
      await vi.advanceTimersByTimeAsync(NOTE_MS + REPLAY_GAP_MS);
    });
    scoredAgainstRoot(screen, before);
  });

  it('rejects a wrong answer, reveals the right one and replays both', async () => {
    const screen = await mount();
    await startAndListen(screen);
    const before = screen.intervals().length;
    await screen.press(WRONG_LABEL);
    expect(screen.haptics.reject).toHaveBeenCalledOnce();
    expect(screen.haptics.confirm).not.toHaveBeenCalled();
    expect(screen.has('IT WAS 5 (E) · NOT 4')).toBe(true);
    expect(screen.has('Playing 4, then 5, over the drone.')).toBe(true);
    expect(screen.mark(WRONG_LABEL)).toBe('wrong');
    expect(screen.mark(RIGHT_LABEL)).toBe('right');
    expect(screen.has('0 of 1')).toBe(true);
    await flush(NOTE_MS + REPLAY_GAP_MS);
    expect(screen.intervals().slice(before)).toEqual([FOURTH, FIFTH]);
    await flush(AUTO_ADVANCE_MS * 2);
    expect(screen.has('IT WAS 5 (E) · NOT 4')).toBe(true);
    expect(screen.byLabel('Next')).toBeDefined();
  });

  it('scores only the first attempt and Next asks a new question', async () => {
    const screen = await mount();
    await startAndListen(screen);
    await screen.press(WRONG_LABEL);
    await screen.press(RIGHT_LABEL);
    expect(screen.haptics.confirm).not.toHaveBeenCalled();
    expect(screen.has('0 of 1')).toBe(true);
    expect(screen.has('IT WAS 5 (E) · NOT 4')).toBe(true);
    pick(PICK_ROOT);
    await screen.press('Next');
    expect(screen.has('QUESTION 2 · LISTEN')).toBe(true);
    expect(screen.tone.setInterval).toHaveBeenLastCalledWith(
      NOTE_VOICE,
      UNISON,
    );
    await screen.press('1, A');
    expect(screen.haptics.confirm).toHaveBeenCalledOnce();
    expect(screen.has('1 of 2')).toBe(true);
  });

  it('replays the question on Hear again without a penalty', async () => {
    const screen = await mount();
    await startAndListen(screen);
    const plays = screen.tone.play.mock.calls.length;
    await screen.press('Hear again');
    expect(screen.tone.play.mock.calls.length).toBe(plays + 1);
    expect(screen.tone.setInterval).toHaveBeenLastCalledWith(NOTE_VOICE, FIFTH);
    expect(screen.has('0 of 0')).toBe(true);
    expect(screen.has('QUESTION 1 · LISTEN')).toBe(true);
  });

  it('sums up a finished session, keeps it on the phone and never opens the mic', async () => {
    const screen = await mount();
    await startAndListen(screen);
    for (let wrong = 0; wrong < WRONG_ANSWERS; wrong++) {
      await screen.press(WRONG_LABEL);
      await screen.press('Next');
    }
    for (let right = WRONG_ANSWERS; right < SESSION_QUESTIONS; right++) {
      await screen.press(RIGHT_LABEL);
      await flush(AUTO_ADVANCE_MS);
    }
    expect(screen.has('Session done')).toBe(true);
    expect(screen.has('18 of 20')).toBe(true);
    expect(screen.has('90% right · best streak 18')).toBe(true);
    expect(screen.has('5 heard as 4, twice')).toBe(true);
    expect(screen.has('1–7')).toBe(true);
    expect(screen.has('Saved on this phone.')).toBe(true);
    expect(screen.store.getState().history).toMatchObject([
      { asked: 20, right: 18, bestStreak: 18, kind: 'notes' },
    ]);
    expect(screen.drone?.stop).toHaveBeenCalledOnce();
    expect(screen.tone.stop).toHaveBeenCalledWith(NOTE_VOICE);
    expect(screen.tuner.start).not.toHaveBeenCalled();
    await screen.press('Again');
    expect(screen.has('Hear the key')).toBe(true);
    expect(screen.has('0 of 0')).toBe(true);
  });

  it('ends early, records nothing unanswered and compares with last week', async () => {
    const lastWeek = record('last-week', daysAgo(DAYS_BEFORE), LAST_WEEK);
    const screen = await mount({ state: { history: [lastWeek] } });
    await begin(screen);
    await screen.press('End session');
    expect(screen.has('Name the degree')).toBe(true);
    expect(screen.store.getState().history).toHaveLength(1);
    await startAndListen(screen);
    await screen.press(RIGHT_LABEL);
    await screen.press('End session');
    expect(screen.has('1 of 1')).toBe(true);
    expect(screen.has('100% right · best streak 1')).toBe(true);
    expect(screen.has('Saved on this phone. Up from 84% last week.')).toBe(
      true,
    );
    expect(screen.store.getState().history).toHaveLength(2);
  });

  it('records an answered session when the screen closes', async () => {
    const screen = await mount();
    await startAndListen(screen);
    await screen.press(RIGHT_LABEL);
    unmountScreen();
    expect(screen.store.getState().history).toMatchObject([
      { asked: 1, right: 1 },
    ]);
    expect(screen.tone.stop).toHaveBeenCalledWith(NOTE_VOICE);
    expect(screen.drone?.stop).toHaveBeenCalledOnce();
  });

  it('falls back to a cadence on the note voice when Drone is missing', async () => {
    const install = vi.fn();
    const screen = await mount({
      withDrone: false,
      props: { onDroneAction: install },
    });
    expect(screen.has('Drone is not installed')).toBe(true);
    expect(
      screen.has(
        'A cadence sets the key, then a note plays. Tap its degree in A major.',
      ),
    ).toBe(true);
    expect(screen.has('Plays the intro, a cadence, then the first note.')).toBe(
      true,
    );
    expect(screen.has('Cadence · Piano · degrees 1–7')).toBe(true);
    await screen.press('Install Drone');
    expect(install).toHaveBeenCalledOnce();
    await screen.press('Start');
    const intro = screen.intervals().length;
    await screen.press('Skip intro');
    await flush(QUESTION_AFTER_CADENCE_MS - 1);
    expect(screen.intervals().slice(intro)).toEqual([
      UNISON,
      FOURTH,
      FIFTH,
      UNISON,
    ]);
    await flush(1);
    expect(screen.intervals().slice(intro)).toEqual([
      UNISON,
      FOURTH,
      FIFTH,
      UNISON,
      FIFTH,
    ]);
    expect(screen.voicings().slice(intro)).toEqual([
      VOICINGS.major,
      VOICINGS.major,
      VOICINGS.major,
      VOICINGS.major,
      VOICINGS.root,
    ]);
    expect(
      new Set(screen.tone.setNote.mock.calls.map(([, midi]) => midi)),
    ).toEqual(new Set([A3]));
  });

  it('uses a Drone provided after register once the screen opens', async () => {
    const screen = await mount({ droneAtRegister: false });
    expect(screen.has('Drone is not installed')).toBe(false);
    await screen.press('Start');
    expect(screen.drone?.play).toHaveBeenCalledOnce();
  });

  it('shows Drone missing when it is switched off before the screen opens', async () => {
    const screen = await mount({ withDrone: false, droneAtRegister: true });
    expect(screen.has('Drone is not installed')).toBe(true);
    expect(screen.has('Cadence · Piano · degrees 1–7')).toBe(true);
  });

  it('offers to turn a switched-off Drone on while Cadence keeps working', async () => {
    const turnOn = vi.fn();
    const screen = await mount({
      withDrone: false,
      props: { droneAbsence: 'switchedOff', onDroneAction: turnOn },
    });
    expect(screen.has('Drone is off')).toBe(true);
    expect(screen.has('Drone is not installed')).toBe(false);
    expect(screen.has('Cadence · Piano · degrees 1–7')).toBe(true);
    await screen.press('Turn on Drone');
    expect(turnOn).toHaveBeenCalledOnce();
  });

  it('plays nothing more once the session ends during the cadence', async () => {
    const screen = await mount({ withDrone: false });
    await begin(screen);
    await flush(CADENCE_STEP_MS);
    const plays = screen.tone.play.mock.calls.length;
    expect(plays).toBeGreaterThan(0);
    await screen.press('End session');
    await flush(QUESTION_AFTER_CADENCE_MS + NOTE_MS);
    expect(screen.tone.play.mock.calls.length).toBe(plays);
  });

  it('plays nothing more once the screen closes during the drone lead-in', async () => {
    const screen = await mount();
    await screen.press('Start');
    await flush(DRONE_LEAD_MS - 1);
    unmountScreen();
    await flush(DRONE_LEAD_MS + NOTE_MS);
    expect(screen.tone.play).not.toHaveBeenCalled();
    expect(screen.drone?.stop).toHaveBeenCalledOnce();
  });

  it('plays nothing more once the screen closes during the cadence', async () => {
    const screen = await mount({ withDrone: false });
    await begin(screen);
    await flush(CADENCE_STEP_MS);
    const plays = screen.tone.play.mock.calls.length;
    expect(plays).toBeGreaterThan(0);
    unmountScreen();
    await flush(QUESTION_AFTER_CADENCE_MS + NOTE_MS);
    expect(screen.tone.play.mock.calls.length).toBe(plays);
  });

  it('plays a minor cadence with a harmonic-minor V', async () => {
    const screen = await mount({
      withDrone: false,
      state: {
        settings: {
          ...INITIAL_STATE.settings,
          key: { tonic: 'A', mode: 'minor' },
          reference: 'cadence',
        },
      },
    });
    await screen.press('Start');
    const intro = screen.voicings().length;
    await screen.press('Skip intro');
    await flush(QUESTION_AFTER_CADENCE_MS);
    expect(screen.voicings().slice(intro)).toEqual([
      VOICINGS.minor,
      VOICINGS.minor,
      VOICINGS.major,
      VOICINGS.minor,
      VOICINGS.root,
    ]);
  });

  it('plays chord questions with their triad quality', async () => {
    pick(PICK_SECOND);
    const screen = await mount({
      state: { settings: { ...INITIAL_STATE.settings, kind: 'chords' } },
    });
    expect(screen.has('Bm')).toBe(true);
    expect(screen.has('G♯°')).toBe(true);
    await startAndListen(screen);
    expect(screen.tone.setInterval).toHaveBeenLastCalledWith(
      NOTE_VOICE,
      SECOND,
    );
    expect(screen.tone.setVoicing).toHaveBeenLastCalledWith(
      NOTE_VOICE,
      VOICINGS.minor,
    );
  });

  it('sets up the exercise from the sheet with tonics spelled per mode', async () => {
    const screen = await mount();
    await screen.press('Exercise: A major · notes. Change exercise');
    await screen.press('Key D');
    expect(screen.store.getState().settings.key).toEqual({
      tonic: 'D',
      mode: 'major',
    });
    expect(screen.drone?.setRoot).not.toHaveBeenCalled();
    await screen.press('Key D♭');
    await screen.press('Minor');
    expect(screen.store.getState().settings.key).toEqual({
      tonic: 'C♯',
      mode: 'minor',
    });
    await screen.press('Degree 7');
    await screen.press('Chords');
    await screen.press('Solfege');
    expect(screen.store.getState().settings).toMatchObject({
      degrees: [1, 2, 3, 4, 5, 6],
      kind: 'chords',
      labels: 'solfege',
    });
    expect(screen.has('Drone on C♯4 · Piano · degrees 1–6 · off')).toBe(true);
  });

  it('picks the shared instrument at the end of the sheet and auditions the root', async () => {
    const screen = await mount();
    await screen.press('Exercise: A major · notes. Change exercise');
    const texts = screen.texts();
    expect(texts.indexOf('Instrument')).toBeGreaterThan(
      texts.indexOf('Session'),
    );
    expect(texts.indexOf('Instrument')).toBeLessThan(texts.indexOf('Done'));
    expect(screen.has(INSTRUMENT_HINT)).toBe(true);
    expect(checkedIn(screen.byLabel('Piano'))).toBe(true);
    await screen.press('Strings');
    expect(screen.tone.instrument.set).toHaveBeenCalledWith(STRINGS);
    expect(screen.tone.instrument.audition).toHaveBeenCalledWith(A3);
    expect(checkedIn(screen.byLabel('Strings'))).toBe(true);
    expect(screen.has('Drone on A3 · Strings · degrees 1–7 · off')).toBe(true);
  });

  it('reads an instrument another tool picked', async () => {
    const screen = await mount({
      state: { settings: { ...INITIAL_STATE.settings, reference: 'cadence' } },
    });
    await act(async () => {
      screen.tone.instrument.set(GUITAR);
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(screen.has('Cadence · Guitar · degrees 1–7')).toBe(true);
  });

  it('renders the idle screen in the light theme', async () => {
    const screen = await mount({ mode: 'light' });
    expect(screen.has('Name the degree')).toBe(true);
    expect(screen.has('0 · best 0')).toBe(true);
  });
});
