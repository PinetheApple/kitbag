import { downloadsTools, nativeToolInstaller } from '@kitbag/core-native';
import {
  configureToolInstall,
  configureToolsPersistence,
  followDownloadedSwitches,
  getToolInstallStore,
  getToolsStore,
} from '@kitbag/core-state';

import { BUILT_TOOL_IDS, HOME_TOOL_IDS } from '@/home/registry';
import { databaseExisted, getDatabase } from '@/runtime/database';
import { storedPreference } from '@/runtime/storedPreference';

import { toolsHistory, toolsPersistence } from './toolsPreference.ts';

const withDownloads = downloadsTools();

configureToolsPersistence(
  toolsPersistence(
    (key) =>
      storedPreference(() => getDatabase().preferences, key, 'tool switch'),
    BUILT_TOOL_IDS,
    toolsHistory(withDownloads, databaseExisted),
  ),
);

if (withDownloads) {
  configureToolInstall({
    native: nativeToolInstaller(),
    toolData: getDatabase().toolData,
    builtIds: BUILT_TOOL_IDS,
    compiledIds: HOME_TOOL_IDS,
  });
  void getToolInstallStore().getState().refresh();
}

followDownloadedSwitches(
  BUILT_TOOL_IDS,
  getToolInstallStore(),
  getToolsStore(),
);
