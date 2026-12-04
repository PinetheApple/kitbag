import {
  configureLastToolPersistence,
  configureToolSubtextPersistence,
} from '@kitbag/core-state';

import { getDatabase } from './database';
import {
  lastToolPreference,
  toolSubtextPreference,
} from './lastToolPreference';

const preferences = () => getDatabase().preferences;

// Imported by the root layout, so the stored tool is loaded before Home renders.
configureLastToolPersistence(lastToolPreference(preferences));
configureToolSubtextPersistence(toolSubtextPreference(preferences));
