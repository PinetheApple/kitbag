import { nativeToolInstaller } from '@kitbag/core-native';
import {
  configureToolInstall,
  configureToolsPersistence,
  followDownloadedSwitches,
  getPlayAlongStore,
  getToolInstallStore,
  getToolsStore,
  songPlayerStore,
  stemPlayerStore,
} from '@kitbag/core-state';

import { compiledTools } from '@/compiledTools';
import {
  BUILT_TOOL_IDS,
  TOOL_IDS_BEFORE_SWITCH_TRACKING,
} from '@/home/registry';
import { databaseExisted, getDatabase } from '@/runtime/database';
import { storedPreference } from '@/runtime/storedPreference';
import { metronomeTransport } from '@/runtime/transportRuntime';

import { stopWhenSwitchedOff, toolStoppers } from './toolStoppers.ts';
import { toolsPersistence } from './toolsPreference.ts';

configureToolsPersistence(
  toolsPersistence(
    (key) =>
      storedPreference(() => getDatabase().preferences, key, 'tool switch'),
    BUILT_TOOL_IDS,
    {
      builtBeforeTracking: TOOL_IDS_BEFORE_SWITCH_TRACKING,
      existingInstall: databaseExisted,
    },
  ),
);

configureToolInstall({
  native: nativeToolInstaller(),
  toolData: getDatabase().toolData,
});

followDownloadedSwitches(
  BUILT_TOOL_IDS,
  getToolInstallStore(),
  getToolsStore(),
);

stopWhenSwitchedOff(
  getToolsStore(),
  toolStoppers({
    metronome: metronomeTransport,
    stemPlayer: stemPlayerStore,
    songPlayer: songPlayerStore,
    playAlong: { getState: () => getPlayAlongStore().getState() },
    drone: compiledTools.drone.drone.actions,
  }),
);
