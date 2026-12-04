import { describe, expect, it } from 'vitest';

import {
  BUSY,
  CONSTANTS,
  fakeHost,
  REED,
} from '../testing/fakeHost.test-helper.ts';
import { createDrone } from './droneStore.ts';

const DRONE = CONSTANTS.voices.drone;
const A3 = CONSTANTS.defaultNote;
const C_PITCH_CLASS = 0;
const OCTAVE = 12;
const HALF_UP = 0.75;
const SHARP_A4 = 442;
const SETTING_KINDS = [
  'setInterval',
  'setNote',
  'setVoicing',
  'setTimbre',
  'setFineCents',
  'setLevel',
];
const UNISON = 1;

function setup() {
  const fake = fakeHost();
  const drone = createDrone(fake.host);
  return {
    fake,
    drone,
    state: () => ({ ...drone.store.getState(), ...drone.power.getState() }),
  };
}

describe('the drone at rest', () => {
  it('starts from the engine defaults, off', () => {
    const { state } = setup();
    expect(state()).toEqual({
      note: A3,
      voicing: 'rootFifth',
      timbre: CONSTANTS.timbres[0]?.id,
      fineCents: 0,
      level: CONSTANTS.defaultLevel,
      on: false,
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
      ['setInterval', DRONE, UNISON],
      ['setNote', DRONE, A3],
      ['setVoicing', DRONE, CONSTANTS.voicings.rootFifth],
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

  it('only store the setting while it is off, sending nothing', async () => {
    const { fake, drone, state } = setup();
    drone.actions.setVoicing('minor');
    await fake.settle();
    expect(state().voicing).toBe('minor');
    expect(state().on).toBe(false);
    expect(fake.calls).toEqual([]);
  });

  it('reach the engine when the stored setting changes underneath', async () => {
    const { fake, drone } = setup();
    drone.actions.play();
    await fake.settle();
    fake.calls.length = 0;
    drone.store.setState({ note: A3 + OCTAVE, voicing: 'minor', timbre: REED });
    await fake.settle();
    expect(fake.calls).toEqual([
      ['setNote', DRONE, A3 + OCTAVE],
      ['setVoicing', DRONE, CONSTANTS.voicings.minor],
      ['setTimbre', DRONE, REED],
    ]);
  });

  it('send only the latest level of a drag while the engine is busy', async () => {
    const { fake, drone, state } = setup();
    drone.actions.play();
    await fake.settle();
    fake.calls.length = 0;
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
  it('writes the one shared A4, never a copy', () => {
    const { fake, drone, state } = setup();
    drone.actions.setA4(SHARP_A4);
    expect(fake.a4Writes).toEqual([SHARP_A4]);
    expect(fake.host.a4.getHz()).toBe(SHARP_A4);
    expect(Object.keys(state())).not.toContain('a4Hz');
  });

  it('holds A4 inside the shared range', () => {
    const { fake, drone } = setup();
    drone.actions.setA4(fake.host.a4.range.max + 1);
    expect(fake.a4Writes).toEqual([fake.host.a4.range.max]);
  });
});

describe('a failing engine', () => {
  it('shows Play again when the start fails, and a later Play starts', async () => {
    const { fake, drone, state } = setup();
    fake.answer(BUSY);
    drone.actions.play();
    await fake.settle();
    expect(state().on).toBe(false);
    fake.answer(CONSTANTS.ok);
    fake.calls.length = 0;
    drone.actions.play();
    await fake.settle();
    expect(state().on).toBe(true);
    expect(fake.calls.at(-1)).toEqual(['start', DRONE]);
  });

  it('shows Play again when the start is rejected', async () => {
    const { fake, drone, state } = setup();
    fake.answer('reject');
    drone.actions.play();
    await fake.settle();
    expect(state().on).toBe(false);
  });

  it('keeps playing when only a setting fails', async () => {
    const { fake, drone, state } = setup();
    drone.actions.play();
    await fake.settle();
    fake.answer(BUSY);
    drone.actions.setLevel(HALF_UP);
    await fake.settle();
    expect(state().on).toBe(true);
  });
});
