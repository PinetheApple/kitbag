import { describe, expect, it } from 'vitest';

import {
  A4_DEFAULT,
  BUSY,
  CONSTANTS,
  fakeHost,
} from '../testing/fakeHost.test-helper.ts';
import { createDrone } from './droneStore.ts';

const DRONE = CONSTANTS.voices.drone;
const A3 = CONSTANTS.defaultNote;
const C_PITCH_CLASS = 0;
const OCTAVE = 12;
const REED = 2;
const HALF_UP = 0.75;
const SHARP_A4 = 442;
const SETTING_KINDS = [
  'setNote',
  'setInterval',
  'setVoicing',
  'setTimbre',
  'setFineCents',
  'setLevel',
];
const UNISON = 0;

function setup() {
  const fake = fakeHost();
  const drone = createDrone(fake.host);
  return { fake, drone, state: () => drone.store.getState() };
}

describe('the drone at rest', () => {
  it('starts from the engine defaults, off', () => {
    const { state } = setup();
    expect(state()).toEqual({
      note: A3,
      voicing: 'root',
      timbre: CONSTANTS.timbres[0]?.id,
      fineCents: 0,
      level: CONSTANTS.defaultLevel,
      on: false,
      lastError: null,
    });
  });

  it('sends nothing until asked', async () => {
    const { fake } = setup();
    await fake.settle();
    expect(fake.calls).toEqual([]);
  });
});

describe('play and stop', () => {
  it('sends the whole setting, then starts the drone voice last', async () => {
    const { fake, drone, state } = setup();
    drone.actions.play();
    expect(state().on).toBe(true);
    await fake.settle();
    expect(fake.calls).toEqual([
      ['setNote', DRONE, A3],
      ['setInterval', DRONE, UNISON],
      ['setVoicing', DRONE, CONSTANTS.voicings.root],
      ['setTimbre', DRONE, CONSTANTS.timbres[0]?.id],
      ['setFineCents', DRONE, 0],
      ['setLevel', DRONE, CONSTANTS.defaultLevel],
      ['start', DRONE],
    ]);
  });

  it('only ever addresses the drone voice', async () => {
    const { fake, drone } = setup();
    drone.actions.play();
    drone.actions.setLevel(HALF_UP);
    drone.actions.stop();
    await fake.settle();
    expect(fake.calls.every(([, voice]) => voice === DRONE)).toBe(true);
  });

  it('stops with one stop and no setting', async () => {
    const { fake, drone, state } = setup();
    drone.actions.play();
    await fake.settle();
    fake.calls.length = 0;
    drone.actions.stop();
    expect(state().on).toBe(false);
    await fake.settle();
    expect(fake.calls).toEqual([['stop', DRONE]]);
  });

  it('toggles between the two', async () => {
    const { fake, drone, state } = setup();
    drone.actions.toggle();
    expect(state().on).toBe(true);
    drone.actions.toggle();
    expect(state().on).toBe(false);
    await fake.settle();
    expect(fake.calls.at(-1)).toEqual(['stop', DRONE]);
  });
});

describe('live changes', () => {
  it('apply at once while playing', async () => {
    const { fake, drone } = setup();
    drone.actions.play();
    await fake.settle();
    fake.calls.length = 0;
    drone.actions.setRoot(C_PITCH_CLASS);
    drone.actions.setVoicing('major');
    drone.actions.setTimbre(REED);
    drone.actions.stepFineCents(1);
    drone.actions.setLevel(HALF_UP);
    await fake.settle();
    expect(fake.calls).toEqual([
      ['setNote', DRONE, A3 - 9],
      ['setVoicing', DRONE, CONSTANTS.voicings.major],
      ['setTimbre', DRONE, REED],
      ['setFineCents', DRONE, 1],
      ['setLevel', DRONE, HALF_UP],
    ]);
  });

  it('only set the drone while it is off, without starting it', async () => {
    const { fake, drone, state } = setup();
    drone.actions.setVoicing('rootFifth');
    await fake.settle();
    expect(state().voicing).toBe('rootFifth');
    expect(state().on).toBe(false);
    expect(fake.calls).toEqual([
      ['setVoicing', DRONE, CONSTANTS.voicings.rootFifth],
    ]);
  });

  it('send only the latest level of a drag while the engine is busy', async () => {
    const { fake, drone, state } = setup();
    const release = fake.hold();
    for (const level of [0.05, 0.1, 0.2, 0.3]) drone.actions.setLevel(level);
    release();
    await fake.settle();
    expect(fake.calls).toEqual([
      ['setLevel', DRONE, 0.05],
      ['setLevel', DRONE, 0.3],
    ]);
    expect(state().level).toBe(0.3);
  });

  it('never let a coalesced setting jump ahead of the start', async () => {
    const { fake, drone } = setup();
    const release = fake.hold();
    drone.actions.play();
    release();
    await fake.settle();
    expect(fake.calls.map(([kind]) => kind)).toEqual([
      ...SETTING_KINDS,
      'start',
    ]);
  });
});

describe('octave and fine tune', () => {
  it('step the octave by twelve semitones', () => {
    const { drone, state } = setup();
    drone.actions.stepOctave(1);
    expect(state().note).toBe(A3 + OCTAVE);
    drone.actions.stepOctave(-1);
    drone.actions.stepOctave(-1);
    expect(state().note).toBe(A3 - OCTAVE);
  });

  it('refuse an octave outside the engine range', async () => {
    const { fake, drone, state } = setup();
    const top = Math.floor((CONSTANTS.noteBounds.max - A3) / OCTAVE);
    for (let step = 0; step < top; step += 1) drone.actions.stepOctave(1);
    await fake.settle();
    fake.calls.length = 0;
    const before = state().note;
    expect(drone.canStepOctave(1)).toBe(false);
    drone.actions.stepOctave(1);
    await fake.settle();
    expect(state().note).toBe(before);
    expect(fake.calls).toEqual([]);
  });

  it('hold the fine tune inside the engine bounds', () => {
    const { drone, state } = setup();
    const span = CONSTANTS.fineCentsBounds.max + 5;
    for (let step = 0; step < span; step += 1) drone.actions.stepFineCents(1);
    expect(state().fineCents).toBe(CONSTANTS.fineCentsBounds.max);
    expect(drone.canStepFineCents(1)).toBe(false);
    expect(drone.canStepFineCents(-1)).toBe(true);
  });

  it('hold the level inside the engine bounds', () => {
    const { drone, state } = setup();
    drone.actions.setLevel(CONSTANTS.levelBounds.max + 1);
    expect(state().level).toBe(CONSTANTS.levelBounds.max);
  });

  it('ignores a timbre the engine does not have', async () => {
    const { fake, drone, state } = setup();
    drone.actions.setTimbre(CONSTANTS.timbres.length);
    await fake.settle();
    expect(state().timbre).toBe(CONSTANTS.timbres[0]?.id);
    expect(fake.calls).toEqual([]);
  });
});

describe('A4', () => {
  it('reads and writes the one shared A4, never a copy', () => {
    const { fake, drone, state } = setup();
    expect(drone.a4Hz()).toBe(A4_DEFAULT);
    drone.actions.setA4(SHARP_A4);
    expect(fake.a4Writes).toEqual([SHARP_A4]);
    expect(drone.a4Hz()).toBe(SHARP_A4);
    expect(Object.keys(state())).not.toContain('a4Hz');
  });

  it('holds A4 inside the shared range and resets to its default', () => {
    const { fake, drone } = setup();
    drone.actions.setA4(fake.host.a4.range.max + 1);
    drone.actions.resetA4();
    expect(fake.a4Writes).toEqual([
      fake.host.a4.range.max,
      fake.host.a4.range.default,
    ]);
  });
});

describe('a failing engine', () => {
  it('records the result and keeps what the user asked for', async () => {
    const { fake, drone, state } = setup();
    fake.answer(BUSY);
    drone.actions.play();
    await fake.settle();
    expect(state().lastError).toBe(BUSY);
    expect(state().on).toBe(true);
  });

  it('records a rejected native call', async () => {
    const { fake, drone, state } = setup();
    fake.answer('reject');
    drone.actions.stop();
    await fake.settle();
    expect(state().lastError).toBe('rejected');
  });

  it('clears the error once a command succeeds', async () => {
    const { fake, drone, state } = setup();
    fake.answer(BUSY);
    drone.actions.setLevel(HALF_UP);
    await fake.settle();
    fake.answer(CONSTANTS.ok);
    drone.actions.setLevel(HALF_UP);
    await fake.settle();
    expect(state().lastError).toBeNull();
  });
});
