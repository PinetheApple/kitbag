import {
  configureToolsPersistence,
  getPlayAlongStore,
  getToolsStore,
  metronomeStore,
  songPlayerStore,
  stemPlayerStore,
} from '@kitbag/core-state';

import { compiledTools } from '@/compiledTools';
import {
  BUILT_TOOL_IDS,
  TOOL_IDS_BEFORE_SWITCH_TRACKING,
} from '@/home/registry';
import {
  hasStoredWebPreferences,
  storedWebPreference,
  WEB_KEY_PREFIX,
} from '@/runtime/storedWebPreference';

import { stopWhenSwitchedOff, toolStoppers } from './toolStoppers.ts';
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

stopWhenSwitchedOff(
  getToolsStore(),
  toolStoppers({
    metronome: {
      active: () => metronomeStore.getState().running,
      release: () => {
        metronomeStore.getState().stop();
      },
    },
    stemPlayer: stemPlayerStore,
    songPlayer: songPlayerStore,
    playAlong: { getState: () => getPlayAlongStore().getState() },
    drone: compiledTools.drone.drone.actions,
  }),
);
