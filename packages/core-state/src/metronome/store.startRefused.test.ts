import { KB_RESULT } from '@kitbag/core-native';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { metronomeCommands } from '../playAlong/store.test-helper.ts';
import { practiceElapsedMs } from './practice.ts';
import { createMetronomeStore } from './store.ts';

const STARTED_AT = 5_000;
const ANSWERED_AT = 5_040;
const LATER = 60_000;
const FAILED = KB_RESULT.KB_ERROR_DEVICE_START_FAILED;

let commands: ReturnType<typeof metronomeCommands>;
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
  commands = metronomeCommands();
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

  it('clears the failure when Play is pressed again', async () => {
    answerStart(Promise.resolve(FAILED));
    store.getState().start();
    await vi.waitFor(() => {
      expect(store.getState().startFailedAt).toBe(ANSWERED_AT);
    });
    store.getState().start();
    expect(store.getState().startFailedAt).toBeNull();
    expect(commands.metronomeStart).toHaveBeenCalledTimes(2);
  });

  it('clears the failure when the card starts the metronome', async () => {
    answerStart(Promise.resolve(FAILED));
    store.getState().start();
    await vi.waitFor(() => {
      expect(store.getState().startFailedAt).toBe(ANSWERED_AT);
    });
    store.setState({ running: true });
    expect(store.getState().startFailedAt).toBeNull();
  });

  it('stops but records nothing when a card start is refused', async () => {
    answerStart(Promise.resolve(FAILED));
    store.getState().startFromCard();
    await vi.waitFor(() => {
      expect(store.getState().running).toBe(false);
    });
    expect(store.getState().startFailedAt).toBeNull();
  });

  it('clears the failure when dismissed', async () => {
    answerStart(Promise.resolve(FAILED));
    store.getState().start();
    await vi.waitFor(() => {
      expect(store.getState().startFailedAt).toBe(ANSWERED_AT);
    });
    store.getState().dismissStartFailed();
    expect(store.getState().startFailedAt).toBeNull();
    expect(store.getState().running).toBe(false);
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
      'a card pause and a card play',
      () => {
        store.setState({ running: false });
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
