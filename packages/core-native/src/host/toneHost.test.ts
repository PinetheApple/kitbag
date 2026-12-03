import { afterEach, describe, expect, it } from 'vitest';

import {
  KB_TONE_DETUNE_CENTS_BOUNDS,
  KB_TONE_NO_SETTING,
  KB_TONE_VOICE,
  KB_TONE_VOICING,
} from '../generated/nativeConstants.gen.ts';
import { KITBAG_HOST_OBJECT_KEY, type HostGlobal } from './KitbagHostObject.ts';
import {
  readToneField,
  readToneSounding,
  writeToneDetune,
} from './toneHost.ts';

type InstalledHost = NonNullable<HostGlobal[typeof KITBAG_HOST_OBJECT_KEY]>;

const DRONE = KB_TONE_VOICE.KB_TONE_VOICE_DRONE;
const NOTE = KB_TONE_VOICE.KB_TONE_VOICE_NOTE;
const DETUNE_CENTS = -37.5;
const BEYOND_DETUNE = 1;
const ROOT = 50;
const FIFTH = 7;
const LEVEL = 0.25;
const slot = globalThis as HostGlobal;

function install(props: Record<string, number>): Record<string, number> {
  slot[KITBAG_HOST_OBJECT_KEY] = props as unknown as InstalledHost;
  return props;
}

afterEach(() => {
  Reflect.deleteProperty(globalThis, KITBAG_HOST_OBJECT_KEY);
});

describe('tone HostObject access', () => {
  it('reads each voice from its own property', () => {
    install({ tone_sounding_0: 1, tone_sounding_1: 0 });
    expect(readToneSounding(DRONE)).toBe(true);
    expect(readToneSounding(NOTE)).toBe(false);
  });

  it('reads the settings the voice reports', () => {
    install({
      tone_note_1: ROOT,
      tone_interval_1: FIFTH,
      tone_voicing_1: KB_TONE_VOICING.KB_TONE_VOICING_MINOR,
      tone_timbre_1: KB_TONE_NO_SETTING,
      tone_level_1: LEVEL,
    });
    expect(
      (['note', 'interval', 'voicing', 'timbre', 'level'] as const).map(
        (field) => readToneField(field, NOTE),
      ),
    ).toEqual([
      ROOT,
      FIFTH,
      KB_TONE_VOICING.KB_TONE_VOICING_MINOR,
      KB_TONE_NO_SETTING,
      LEVEL,
    ]);
  });

  it('reads nothing before the HostObject is installed', () => {
    expect(readToneSounding(DRONE)).toBe(false);
    expect(readToneField('note', DRONE)).toBeUndefined();
  });

  it('writes the detune to the voice it names', () => {
    const host = install({});
    writeToneDetune(NOTE, DETUNE_CENTS);
    expect(host).toEqual({ tone_detune_cents_1: DETUNE_CENTS });
  });

  it('clamps the detune to the engine range', () => {
    const host = install({});
    writeToneDetune(DRONE, KB_TONE_DETUNE_CENTS_BOUNDS.max + BEYOND_DETUNE);
    expect(host.tone_detune_cents_0).toBe(KB_TONE_DETUNE_CENTS_BOUNDS.max);
    writeToneDetune(DRONE, KB_TONE_DETUNE_CENTS_BOUNDS.min - BEYOND_DETUNE);
    expect(host.tone_detune_cents_0).toBe(KB_TONE_DETUNE_CENTS_BOUNDS.min);
  });

  it('drops a detune before the HostObject is installed', () => {
    expect(() => {
      writeToneDetune(DRONE, DETUNE_CENTS);
    }).not.toThrow();
  });

  it.each([readToneField, readToneSounding, writeToneDetune])(
    '%o is worklet-marked',
    (fn) => {
      expect(String(fn)).toMatch(/^function \w+\([^)]*\) \{\s*['"]worklet['"]/);
    },
  );
});
