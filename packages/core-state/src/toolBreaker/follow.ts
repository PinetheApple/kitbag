import { KB_TOOL_INSTALL_STAGE } from '@kitbag/core-native';
import type { StoreApi } from 'zustand/vanilla';

import type { ToolInstallStore } from '../tools/installStore.ts';
import type { ToolsStore } from '../tools/store.ts';
import type { ToolBreakerStore } from './store.ts';

function switchedOn(state: ToolsStore, before: ToolsStore): readonly string[] {
  return before.off.filter((toolId) => !state.off.includes(toolId));
}

function installedNow(
  state: ToolInstallStore,
  before: ToolInstallStore,
): readonly string[] {
  const installed = KB_TOOL_INSTALL_STAGE.installed;
  return Object.entries(state.jobs)
    .filter(
      ([toolId, job]) =>
        job.stage === installed && before.jobs[toolId]?.stage !== installed,
    )
    .map(([toolId]) => toolId);
}

export function followToolBreakerResets(
  breaker: Pick<StoreApi<ToolBreakerStore>, 'getState'>,
  tools: Pick<StoreApi<ToolsStore>, 'subscribe'>,
  install: Pick<StoreApi<ToolInstallStore>, 'subscribe'>,
): () => void {
  const reset = (toolIds: readonly string[]) => {
    for (const toolId of toolIds) breaker.getState().reset(toolId);
  };
  const stopSwitches = tools.subscribe((state, before) => {
    reset(switchedOn(state, before));
  });
  const stopInstalls = install.subscribe((state, before) => {
    reset(installedNow(state, before));
  });
  return () => {
    stopSwitches();
    stopInstalls();
  };
}
