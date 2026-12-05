import {
  downloadsTools,
  installBundledTool,
  nativeToolInstaller,
} from '@kitbag/core-native';
import {
  configureToolBridge,
  configureToolInstall,
  configureToolsPersistence,
  followDownloadedSwitches,
  getToolBridgeStore,
  getToolInstallStore,
  getToolsStore,
} from '@kitbag/core-state';

import { BUILT_TOOL_IDS, HOME_TOOL_IDS } from '@/home/registry';
import { databaseExisted, getDatabase } from '@/runtime/database';
import { storedPreference } from '@/runtime/storedPreference';
import { toolBridgePersistence } from '@/runtime/toolBridgePreference';
import { bridgeOnStart } from '@/tools/bridgeOnStart';
import { bridgedTools, parseToolBridge } from '@/tools/toolBridge';

import toolBridgeJson from '../../tool-bridge.json';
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
  configureToolBridge({
    persistence: toolBridgePersistence((key) =>
      storedPreference(() => getDatabase().preferences, key, 'tool bridge'),
    ),
    installBundled: installBundledTool,
  });
  void bridgeOnStart({
    bridged: bridgedTools(parseToolBridge(toolBridgeJson), new Date()),
    upgrading: databaseExisted,
    installs: getToolInstallStore(),
    tools: getToolsStore(),
    bridge: getToolBridgeStore(),
  });
}

followDownloadedSwitches(
  BUILT_TOOL_IDS,
  getToolInstallStore(),
  getToolsStore(),
);
