import { TONE_INSTRUMENT_KEY, type Preferences } from '@kitbag/core-db';
import { describe, expect, it } from 'vitest';

import { instrumentPreference } from './instrumentPreference.ts';

const GUITAR = 6;

function memoryPreferences(): Preferences {
  const data = new Map<string, string>();
  return {
    get: (key) => data.get(key),
    set: (key, value) => {
      data.set(key, value);
      return Promise.resolve();
    },
  };
}

describe('the shared instrument on the database', () => {
  it('survives a reload', () => {
    const preferences = memoryPreferences();
    instrumentPreference(() => preferences).save(GUITAR);
    expect(instrumentPreference(() => preferences).load()).toBe(GUITAR);
  });

  it('has nothing to restore on a fresh install or an unreadable value', async () => {
    const preferences = memoryPreferences();
    expect(instrumentPreference(() => preferences).load()).toBeUndefined();
    await preferences.set(TONE_INSTRUMENT_KEY, 'piano');
    expect(instrumentPreference(() => preferences).load()).toBeUndefined();
  });
});
