import { afterEach, describe, expect, it } from 'vitest';

import { KB_TUNER_NO_NOTE } from '../generated/nativeConstants.gen.ts';
import { KITBAG_HOST_OBJECT_KEY } from './KitbagHostObject.ts';
import {
  readTunerCanHear,
  readTunerCents,
  readTunerMeasuredNote,
  readTunerNoSound,
  readTunerTargetNote,
} from './tunerReads.ts';

const HELD = {
  tuner_error_cents: -12.5,
  tuner_measured_midi: 54.875,
  tuner_target_midi: 55,
  tuner_can_hear_note: 1,
  tuner_no_sound_issue: 0,
};

afterEach(() => {
  Reflect.deleteProperty(globalThis, KITBAG_HOST_OBJECT_KEY);
});

describe('tuner worklet reads', () => {
  it('read the held note from its HostObject properties', () => {
    Reflect.set(globalThis, KITBAG_HOST_OBJECT_KEY, HELD);
    expect([
      readTunerCents(),
      readTunerMeasuredNote(),
      readTunerTargetNote(),
      readTunerCanHear(),
    ]).toEqual([
      HELD.tuner_error_cents,
      HELD.tuner_measured_midi,
      HELD.tuner_target_midi,
      true,
    ]);
  });

  it('hear nothing when the detector holds no note', () => {
    Reflect.set(globalThis, KITBAG_HOST_OBJECT_KEY, {
      ...HELD,
      tuner_can_hear_note: 0,
    });
    expect(readTunerCanHear()).toBe(false);
  });

  it('raise the no-sound issue only while the engine reports it', () => {
    Reflect.set(globalThis, KITBAG_HOST_OBJECT_KEY, HELD);
    expect(readTunerNoSound()).toBe(false);
    Reflect.set(globalThis, KITBAG_HOST_OBJECT_KEY, {
      ...HELD,
      tuner_no_sound_issue: 1,
    });
    expect(readTunerNoSound()).toBe(true);
  });

  it('read no measured note while the engine measures none', () => {
    Reflect.set(globalThis, KITBAG_HOST_OBJECT_KEY, {
      ...HELD,
      tuner_measured_midi: 0,
    });
    expect(readTunerMeasuredNote()).toBe(KB_TUNER_NO_NOTE);
  });

  it('read silence before the HostObject is installed', () => {
    expect([
      readTunerCents(),
      readTunerMeasuredNote(),
      readTunerTargetNote(),
      readTunerCanHear(),
      readTunerNoSound(),
    ]).toEqual([0, KB_TUNER_NO_NOTE, KB_TUNER_NO_NOTE, false, false]);
  });

  it.each([
    readTunerCents,
    readTunerMeasuredNote,
    readTunerTargetNote,
    readTunerCanHear,
    readTunerNoSound,
  ])('%o is worklet-marked', (fn) => {
    expect(String(fn)).toMatch(/^function \w+\(\) \{\s*['"]worklet['"]/);
  });
});
