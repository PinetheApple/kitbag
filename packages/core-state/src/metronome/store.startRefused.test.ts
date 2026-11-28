import { KB_RESULT } from '@kitbag/core-native';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { type MetronomeCommands } from './commands.ts';
import { practiceElapsedMs } from './practice.ts';
import { createMetronomeStore } from './store.ts';

const STARTED_AT = 5_000;
const ANSWERED_AT = 5_040;
const LATER = 60_000;
const FAILED = KB_RESULT.KB_ERROR_DEVICE_START_FAILED;

function makeCommands() {
  return {
    start: vi.fn(() => Promise.resolve(0)),
    metronomeStart: vi.fn(() => Promise.resolve<number>(KB_RESULT.KB_OK)),
    metronomeStop: vi.fn(),
    metronomePause: vi.fn(),
    setTempo: vi.fn(),
    setBeats: vi.fn(),
    setSubdivision: vi.fn(),
    setSubdivisionAccents: vi.fn(),
    setAccent: vi.fn(),
    setPoly: vi.fn(),
    setPolyAccent: vi.fn(),
    setPolyAgainst: vi.fn(),
    setSounds: vi.fn(),
    previewSound: vi.fn(),
    setCountIn: vi.fn(),
    setVolume: vi.fn(),
    setLatencyOffset: vi.fn(),
    setRamp: vi.fn(),
    setBarMute: vi.fn(),
    engineHold: vi.fn(() => Promise.resolve<number>(KB_RESULT.KB_OK)),
    engineRelease: vi.fn(),
  } satisfies MetronomeCommands;
}

let commands: ReturnType<typeof makeCommands>;
let clock: number;
let store: ReturnType<typeof createMetronomeStore>;

function answerStart(result: Promise<number>) {
  commands.metronomeStart.mockImplementationOnce(() =>
    result.finally(() => {
      clock = ANSWERED_AT;
    }),
  );
}

function answered() {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

beforeEach(() => {
  commands = makeCommands();
  clock = STARTED_AT;
  store = createMetronomeStore(
    commands,
    () => 0,
    () => 0,
    () => clock,
  );
});

describe('a start the engine cannot make', () => {
  it('shows playing at once, then stopped once the engine refuses', async () => {
    answerStart(Promise.resolve(FAILED));
    store.getState().start();
    expect(store.getState().running).toBe(true);
    await vi.waitFor(() => {
      expect(store.getState().running).toBe(false);
    });
    expect(store.getState().startFailedAt).toBe(ANSWERED_AT);
  });

  it('adds nothing to the practice clock', async () => {
    answerStart(Promise.resolve(FAILED));
    store.getState().start();
    await vi.waitFor(() => {
      expect(store.getState().running).toBe(false);
    });
    expect(store.getState().practice.stretchStartedAt).toBeNull();
    expect(practiceElapsedMs(store.getState().practice, LATER)).toBe(0);
  });

  it('treats a start that never reached the engine as refused', async () => {
    answerStart(Promise.reject(new Error('no module')));
    store.getState().start();
    await vi.waitFor(() => {
      expect(store.getState().startFailedAt).toBe(ANSWERED_AT);
    });
    expect(store.getState().running).toBe(false);
  });

  it('leaves a started metronome playing with no failure recorded', async () => {
    store.getState().start();
    await answered();
    expect(store.getState().running).toBe(true);
    expect(store.getState().startFailedAt).toBeNull();
  });

  it('records nothing when the card paused before the refusal came back', async () => {
    let refuse: (value: number) => void = () => undefined;
    answerStart(
      new Promise<number>((resolve) => {
        refuse = resolve;
      }),
    );
    store.getState().start();
    store.setState({ running: false });
    refuse(FAILED);
    await answered();
    expect(store.getState().startFailedAt).toBeNull();
  });

  it.each([
    [
      'a newer start',
      () => {
        store.getState().start();
      },
    ],
    [
      'a stop and a card play',
      () => {
        store.getState().stop();
        store.setState({ running: true });
      },
    ],
    [
      'a pause and a card play',
      () => {
        store.getState().pause();
        store.setState({ running: true });
      },
    ],
  ])('ignores a refusal answered after %s', async (_, between) => {
    let refuse: (value: number) => void = () => undefined;
    const refused = new Promise<number>((resolve) => {
      refuse = resolve;
    });
    answerStart(refused);
    store.getState().start();
    between();
    refuse(FAILED);
    await answered();
    expect(store.getState().running).toBe(true);
    expect(store.getState().startFailedAt).toBeNull();
  });
});
