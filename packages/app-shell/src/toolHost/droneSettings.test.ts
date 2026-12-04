import { openTestDatabase } from '@kitbag/core-db/src/sqlite.test-helper';
import { createToolDataRepository } from '@kitbag/core-db/src/tool-data-repository';
import { flushToolStores } from '@kitbag/core-state';
import { createDrone } from '@kitbag/tool-drone/src/logic/droneStore.ts';
import {
  CONSTANTS,
  fakeHost,
  REED,
} from '@kitbag/tool-drone/src/testing/fakeHost.test-helper.ts';
import { describe, expect, it } from 'vitest';

import { TOOL_ID } from '@/home/toolRoutes';

import { hostFor } from './hostFor.ts';

const SETTINGS_KEY = 'settings';
const DRONE = CONSTANTS.voices.drone;
const D_PITCH_CLASS = 2;
const QUIET = 0.25;
const SHARPER = 3;
const SAVED = { note: 62, voicing: 'minor', timbre: REED, level: QUIET };
const OUT_OF_RANGE = { voicing: 'sus4', level: 7 };

function launcher() {
  const repository = createToolDataRepository(openTestDatabase());
  const saved = repository.forTool(TOOL_ID.drone);
  const launch = () => {
    const fake = fakeHost();
    const drone = createDrone(
      hostFor(TOOL_ID.drone, fake.host, () => repository),
    );
    return { fake, drone };
  };
  return { saved, launch };
}

describe('Drone settings', () => {
  it('keep root, voicing, level and fine tune across a restart', async () => {
    const { saved, launch } = launcher();
    const before = launch().drone;
    await before.store.hydrated;
    before.actions.setRoot(D_PITCH_CLASS);
    before.actions.setVoicing('major');
    before.actions.setLevel(QUIET);
    before.actions.stepFineCents(SHARPER);
    before.actions.play();
    await flushToolStores();

    const after = launch().drone;
    await after.store.hydrated;

    expect(after.store.getState()).toEqual(before.store.getState());
    expect(after.store.getState()).toMatchObject({
      voicing: 'major',
      level: QUIET,
      fineCents: SHARPER,
    });
    const row: unknown = JSON.parse((await saved.get(SETTINGS_KEY)) ?? 'null');
    expect(row).not.toHaveProperty('on');
  });

  it('send the loaded settings to a drone started before they loaded', async () => {
    const { saved, launch } = launcher();
    await saved.set(SETTINGS_KEY, JSON.stringify(SAVED));
    const { fake, drone } = launch();
    drone.actions.play();
    await drone.store.hydrated;
    await fake.settle();

    expect(fake.calls).toEqual(
      expect.arrayContaining([
        ['setNote', DRONE, SAVED.note],
        ['setVoicing', DRONE, CONSTANTS.voicings.minor],
        ['setLevel', DRONE, QUIET],
      ]),
    );
  });

  it('fall back to the defaults for loaded settings the engine cannot play', async () => {
    const { saved, launch } = launcher();
    await saved.set(SETTINGS_KEY, JSON.stringify(OUT_OF_RANGE));
    const { fake, drone } = launch();
    drone.actions.play();
    await drone.store.hydrated;
    await fake.settle();

    expect(drone.store.getState()).toMatchObject({
      voicing: 'rootFifth',
      level: CONSTANTS.levelBounds.max,
    });
    expect(fake.calls.flat()).not.toContain(undefined);
  });

  it('move a timbre saved by the 1.4 Drone to the shared instrument once, then drop it', async () => {
    const { saved, launch } = launcher();
    await saved.set(SETTINGS_KEY, JSON.stringify(SAVED));
    const first = launch();
    await first.drone.store.hydrated;
    await first.fake.settle();

    expect(first.fake.calls).toEqual([['setTimbre', DRONE, REED]]);
    const row: unknown = JSON.parse((await saved.get(SETTINGS_KEY)) ?? 'null');
    expect(row).not.toHaveProperty('timbre');
    expect(row).toMatchObject({ note: SAVED.note, level: QUIET });

    const second = launch();
    await second.drone.store.hydrated;
    await second.fake.settle();
    expect(second.fake.calls).toEqual([]);
  });
});
