import { TONE_INSTRUMENT_KEY, type Preferences } from '@kitbag/core-db';
import type { InstrumentPersistence } from '@kitbag/core-state';

import { storedPreference, type StoredPreference } from './storedPreference';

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
    storedPreference(preferences, TONE_INSTRUMENT_KEY, 'tone instrument'),
  );
}
