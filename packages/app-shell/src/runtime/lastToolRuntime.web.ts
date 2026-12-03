import { configureLastToolPersistence } from '@kitbag/core-state';

import { lastToolPersistence } from './lastToolPreference';
import { storedWebPreference } from './storedWebPreference';

configureLastToolPersistence(
  lastToolPersistence(
    storedWebPreference('kitbag.lastTool'),
    storedWebPreference('kitbag.lastToolTile'),
  ),
);
