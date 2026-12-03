import { downloadsTools, nativeToolInstaller } from '@kitbag/core-native';
import {
  configureToolInstall,
  configureToolsPersistence,
  followDownloadedSwitches,
  getToolInstallStore,
  getToolsStore,
} from '@kitbag/core-state';

import {
  BUILT_TOOL_IDS,
  TOOL_IDS_BEFORE_SWITCH_TRACKING,
} from '@/home/registry';
import { databaseExisted, getDatabase } from '@/runtime/database';
import { storedPreference } from '@/runtime/storedPreference';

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

if (downloadsTools()) {
  configureToolInstall({
    native: nativeToolInstaller(),
    toolData: getDatabase().toolData,
  });
  void getToolInstallStore().getState().refresh();
}

followDownloadedSwitches(
  BUILT_TOOL_IDS,
  getToolInstallStore(),
  getToolsStore(),
);
