import { openTestDatabase } from '@kitbag/core-db/src/sqlite.test-helper';
import { createToolDataRepository } from '@kitbag/core-db/src/tool-data-repository';
import { flushToolStores } from '@kitbag/core-state';
import { createDrone } from '@kitbag/tool-drone/src/logic/droneStore.ts';
import { fakeHost } from '@kitbag/tool-drone/src/testing/fakeHost.test-helper.ts';
import { describe, expect, it } from 'vitest';

import { TOOL_ID } from '@/home/toolRoutes';

import { hostFor } from './hostFor.ts';

const D_PITCH_CLASS = 2;
const REED = 2;
const QUIET = 0.25;
const SHARPER = 3;

function launcher() {
  const repository = createToolDataRepository(openTestDatabase());
  return () =>
    createDrone(hostFor(TOOL_ID.drone, fakeHost().host, () => repository));
}

describe('Drone settings', () => {
  it('keep root, voicing, timbre, level and fine tune across a restart', async () => {
    const launch = launcher();
    const before = launch();
    await before.store.hydrated;
    before.actions.setRoot(D_PITCH_CLASS);
    before.actions.setVoicing('major');
    before.actions.setTimbre(REED);
    before.actions.setLevel(QUIET);
    before.actions.stepFineCents(SHARPER);
    before.actions.play();
    await flushToolStores();

    const after = launch();
    await after.store.hydrated;

    expect(after.store.getState()).toEqual(before.store.getState());
    expect(after.store.getState()).toMatchObject({
      voicing: 'major',
      timbre: REED,
      level: QUIET,
      fineCents: SHARPER,
    });
    expect(after.power.getState().on).toBe(false);
  });
});
