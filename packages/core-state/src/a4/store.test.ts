import { KB_RESULT, KB_TUNER_A4_HZ } from '@kitbag/core-native';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { MAX_BUSY_RETRIES } from '../tuner/commands.ts';
import { createTunerStore } from '../tuner/store.ts';
import { BUSY, GUITAR, makeFakes, settle } from '../tuner/store.test-helper.ts';
import { createA4Store } from './store.ts';

const CONCERT = 442;
const BAROQUE = 415;

let fakes: ReturnType<typeof makeFakes>;
let wait: ReturnType<typeof vi.fn<() => Promise<void>>>;
let a4: ReturnType<typeof createA4Store>;

beforeEach(() => {
  fakes = makeFakes();
  wait = vi.fn(() => Promise.resolve());
  a4 = createA4Store({ commands: () => fakes.runtime.commands, wait });
});

describe('the shared A4', () => {
  it('pushes the engine default at startup until the user picks one', async () => {
    await a4.getState().push();
    expect(fakes.calls).toEqual([['tunerSetA4', KB_TUNER_A4_HZ.default]]);
  });

  it('pushes the picked A4 at startup', async () => {
    a4.getState().setA4(CONCERT);
    await settle();
    fakes.calls.length = 0;
    await a4.getState().push();
    expect(fakes.calls).toEqual([['tunerSetA4', CONCERT]]);
  });

  it('sends a change with no tuner open, so the drone retunes', async () => {
    a4.getState().setA4(BAROQUE);
    await settle();
    expect(a4.getState().a4Hz).toBe(BAROQUE);
    expect(fakes.calls).toEqual([['tunerSetA4', BAROQUE]]);
  });

  it('sends one push for a change made while the tuner is open', async () => {
    const tuner = createTunerStore({
      runtime: () => fakes.runtime,
      a4: () => a4,
      wait,
    });
    tuner.getState().enter(GUITAR);
    await settle();
    fakes.calls.length = 0;
    a4.getState().setA4(CONCERT);
    await settle();
    expect(fakes.calls).toEqual([['tunerSetA4', CONCERT]]);
  });

  it('ignores an A4 that is not a positive number', async () => {
    for (const bad of [Number.NaN, 0, -440, Number.POSITIVE_INFINITY]) {
      a4.getState().setA4(bad);
    }
    await settle();
    expect(a4.getState().a4Hz).toBeNull();
    expect(fakes.calls).toEqual([]);
  });

  it('retries a busy push within the bound', async () => {
    fakes.script('tunerSetA4', [BUSY, BUSY]);
    a4.getState().setA4(CONCERT);
    await settle();
    expect(fakes.names()).toEqual(['tunerSetA4', 'tunerSetA4', 'tunerSetA4']);
    expect(a4.getState().pushError).toBeNull();
  });

  it('records a push that stays busy past the bound', async () => {
    fakes.script('tunerSetA4', Array<number>(MAX_BUSY_RETRIES + 1).fill(BUSY));
    a4.getState().setA4(CONCERT);
    await settle();
    expect(a4.getState().pushError).toBe(BUSY);
  });

  it('records a rejection and clears it on the next success', async () => {
    fakes.runtime.commands.tunerSetA4 = () => Promise.reject(new Error('boom'));
    a4.getState().setA4(CONCERT);
    await settle();
    expect(a4.getState().pushError).toBe('rejected');

    fakes.runtime.commands.tunerSetA4 = () => Promise.resolve(KB_RESULT.KB_OK);
    a4.getState().setA4(BAROQUE);
    await settle();
    expect(a4.getState().pushError).toBeNull();
  });

  it('sends the newest A4 when changes queue up', async () => {
    a4.getState().setA4(CONCERT);
    a4.getState().setA4(BAROQUE);
    await settle();
    expect(fakes.calls.at(-1)).toEqual(['tunerSetA4', BAROQUE]);
  });
});
