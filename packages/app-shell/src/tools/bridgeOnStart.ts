import type {
  ToolBridgeStore,
  ToolInstallStore,
  ToolsStore,
} from '@kitbag/core-state';
import type { StoreApi } from 'zustand/vanilla';

import {
  BUILT_TOOL_IDS,
  TOOL_IDS_BEFORE_SWITCH_TRACKING,
} from '../home/registry.ts';

export interface BridgeStart {
  readonly bridged: readonly string[];
  readonly upgrading: () => boolean;
  readonly installs: Pick<
    StoreApi<Pick<ToolInstallStore, 'catalogue' | 'data' | 'refresh'>>,
    'getState' | 'subscribe'
  >;
  readonly tools: Pick<
    StoreApi<Pick<ToolsStore, 'storedSwitch' | 'freshInstall'>>,
    'getState'
  >;
  readonly bridge: Pick<StoreApi<ToolBridgeStore>, 'getState'>;
}

export async function bridgeOnStart({
  bridged,
  upgrading,
  installs,
  tools,
  bridge,
}: BridgeStart): Promise<void> {
  if (bridged.length === 0 || !upgrading()) {
    bridge.getState().skip(bridged);
    await installs.getState().refresh();
    return;
  }
  installs.subscribe((state, before) => {
    if (state.catalogue !== before.catalogue)
      bridge.getState().settle(bridged, state.catalogue);
  });
  if (!(await installs.getState().refresh())) return;
  const { catalogue, data } = installs.getState();
  const { storedSwitch, freshInstall } = tools.getState();
  const { installed } = await bridge.getState().run({
    bridged,
    catalogue,
    builtIds: BUILT_TOOL_IDS,
    history: {
      storedSwitch,
      builtBeforeTracking: TOOL_IDS_BEFORE_SWITCH_TRACKING,
      freshInstall,
      data,
    },
  });
  if (installed.length > 0) await installs.getState().refresh();
}
