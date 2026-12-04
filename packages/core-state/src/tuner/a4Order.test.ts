import { expect, it, vi } from 'vitest';

import { configureA4Commands } from '../a4/runtime.ts';
import { a4Store, createA4Store } from '../a4/store.ts';
import { createTunerStore } from './store.ts';
import { GUITAR, makeFakes, OK, settle } from './store.test-helper.ts';

const ORCHESTRAL_A4 = 442;
const BAROQUE_A4 = 415;

it('sends one push for a change made while the tuner is open', async () => {
  const fakes = makeFakes();
  const wait = vi.fn(() => Promise.resolve());
  const a4 = createA4Store({ commands: () => fakes.runtime.commands, wait });
  const tuner = createTunerStore({ runtime: () => fakes.runtime, wait });
  tuner.getState().enter(GUITAR);
  await settle();
  fakes.calls.length = 0;
  a4.getState().setA4(ORCHESTRAL_A4);
  await settle();
  expect(fakes.calls).toEqual([['tunerSetA4', ORCHESTRAL_A4]]);
});

it('sends the newest A4 last while the tuner queue is backed up', async () => {
  const fakes = makeFakes();
  configureA4Commands(fakes.runtime.commands);
  let releaseTuning: () => void = () => undefined;
  fakes.runtime.commands.tunerSetTuning = (...args) => {
    fakes.calls.push(['tunerSetTuning', ...args]);
    return new Promise<number>((resolve) => {
      releaseTuning = () => {
        resolve(OK);
      };
    });
  };
  const tuner = createTunerStore({ runtime: () => fakes.runtime });

  a4Store.getState().setA4(ORCHESTRAL_A4);
  await settle();
  tuner.getState().enter(GUITAR);
  await settle();
  a4Store.getState().setA4(BAROQUE_A4);
  await settle();
  releaseTuning();
  await settle();

  const sent = fakes.calls.filter(([name]) => name === 'tunerSetA4');
  expect(sent.at(-1)).toEqual(['tunerSetA4', BAROQUE_A4]);
});
