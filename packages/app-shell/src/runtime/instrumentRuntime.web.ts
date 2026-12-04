import {
  configureInstrumentPersistence,
  instrumentStore,
} from '@kitbag/core-state';

import { instrumentPersistence } from './instrumentPreference';
import { storedWebPreference } from './storedWebPreference';

configureInstrumentPersistence(
  instrumentPersistence(storedWebPreference('kitbag.toneInstrument')),
);
instrumentStore
  .getState()
  .push()
  .catch(() => undefined);
