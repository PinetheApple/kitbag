import { configureToolsPersistence } from '@kitbag/core-state';

import {
  BUILT_TOOL_IDS,
  TOOL_IDS_BEFORE_SWITCH_TRACKING,
} from '@/home/registry';
import {
  hasStoredWebPreferences,
  storedWebPreference,
  WEB_KEY_PREFIX,
} from '@/runtime/storedWebPreference';

import { toolsPersistence } from './toolsPreference.ts';

configureToolsPersistence(
  toolsPersistence(
    (key) => storedWebPreference(`${WEB_KEY_PREFIX}${key}`),
    BUILT_TOOL_IDS,
    {
      builtBeforeTracking: TOOL_IDS_BEFORE_SWITCH_TRACKING,
      existingInstall: hasStoredWebPreferences,
    },
  ),
);
