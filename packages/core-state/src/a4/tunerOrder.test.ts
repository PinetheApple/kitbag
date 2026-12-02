import { expect, it } from 'vitest';

import { configureTunerRuntime } from '../tuner/runtime.ts';
import { createTunerStore } from '../tuner/store.ts';
import { GUITAR, makeFakes, OK, settle } from '../tuner/store.test-helper.ts';
import { a4Store } from './store.ts';

const ORCHESTRAL_A4 = 442;
const BAROQUE_A4 = 415;

it('sends the newest A4 last while the tuner queue is backed up', async () => {
  const fakes = makeFakes();
  configureTunerRuntime(fakes.runtime);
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
