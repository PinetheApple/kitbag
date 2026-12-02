import { afterEach, describe, expect, it } from 'vitest';

import { KB_TONE_VOICE } from '../generated/nativeConstants.gen.ts';
import { KITBAG_HOST_OBJECT_KEY, type HostGlobal } from './KitbagHostObject.ts';
import { readToneSounding, writeToneDetune } from './toneHost.ts';

type InstalledHost = NonNullable<HostGlobal[typeof KITBAG_HOST_OBJECT_KEY]>;

const DRONE = KB_TONE_VOICE.KB_TONE_VOICE_DRONE;
const NOTE = KB_TONE_VOICE.KB_TONE_VOICE_NOTE;
const DETUNE_CENTS = -37.5;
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

  it('reads silent before the HostObject is installed', () => {
    expect(readToneSounding(DRONE)).toBe(false);
  });

  it('writes the detune to the voice it names', () => {
    const host = install({});
    writeToneDetune(NOTE, DETUNE_CENTS);
    expect(host).toEqual({ tone_detune_cents_1: DETUNE_CENTS });
  });

  it('drops a detune before the HostObject is installed', () => {
    expect(() => {
      writeToneDetune(DRONE, DETUNE_CENTS);
    }).not.toThrow();
  });

  it.each([readToneSounding, writeToneDetune])('%o is worklet-marked', (fn) => {
    expect(String(fn)).toMatch(/^function \w+\([^)]*\) \{\s*['"]worklet['"]/);
  });
});
