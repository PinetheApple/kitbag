import {
  configureLastToolPersistence,
  configureToolSubtextPersistence,
} from '@kitbag/core-state';

import {
  lastToolPersistence,
  toolSubtextPersistence,
} from './lastToolPreference';
import { storedWebPreference } from './storedWebPreference';

configureLastToolPersistence(
  lastToolPersistence(
    storedWebPreference('kitbag.lastTool'),
    storedWebPreference('kitbag.lastToolTile'),
  ),
);
configureToolSubtextPersistence(
  toolSubtextPersistence(storedWebPreference('kitbag.toolHomeSubtexts')),
);
