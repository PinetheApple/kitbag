import {
  configureInstrumentPersistence,
  instrumentStore,
} from '@kitbag/core-state';

import { getDatabase } from './database';
import { instrumentPreference } from './instrumentPreference';

configureInstrumentPersistence(
  instrumentPreference(() => getDatabase().preferences),
);
instrumentStore
  .getState()
  .push()
  .catch(() => undefined);
