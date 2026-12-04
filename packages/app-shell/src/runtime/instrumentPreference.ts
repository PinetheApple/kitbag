import type { Preferences } from '@kitbag/core-db';
import type { InstrumentPersistence } from '@kitbag/core-state';

import { storedPreference, type StoredPreference } from './storedPreference';

const KEY = 'tone_instrument';
const RADIX = 10;

export function instrumentPersistence(
  stored: StoredPreference,
): InstrumentPersistence {
  return {
    load: () => {
      const id = Number.parseInt(stored.read() ?? '', RADIX);
      return Number.isNaN(id) ? undefined : id;
    },
    save: (instrument) => {
      stored.write(String(instrument));
    },
  };
}

export function instrumentPreference(
  preferences: () => Preferences,
): InstrumentPersistence {
  return instrumentPersistence(
    storedPreference(preferences, KEY, 'tone instrument'),
  );
}
