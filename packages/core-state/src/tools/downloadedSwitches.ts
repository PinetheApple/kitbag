import { KB_TOOL_INSTALL_STAGE } from '@kitbag/core-native';
import type { StoreApi } from 'zustand/vanilla';

import { toolSections } from './catalogue.ts';
import type { ToolInstallStore } from './installStore.ts';
import type { ToolsStore } from './store.ts';

function freshInstalls(
  builtIds: readonly string[],
  state: ToolInstallStore,
  before: ToolInstallStore,
): readonly string[] {
  const installed = KB_TOOL_INSTALL_STAGE.installed;
  const onPhone = toolSections(builtIds, before.catalogue).downloaded.map(
    (tool) => tool.toolId,
  );
  return Object.entries(state.jobs)
    .filter(
      ([toolId, job]) =>
        job.stage === installed &&
        before.jobs[toolId]?.stage !== installed &&
        !onPhone.includes(toolId),
    )
    .map(([toolId]) => toolId);
}

export function followDownloadedSwitches(
  builtIds: readonly string[],
  install: Pick<StoreApi<ToolInstallStore>, 'getState' | 'subscribe'>,
  tools: Pick<StoreApi<ToolsStore>, 'getState'>,
): () => void {
  const load = ({ catalogue }: ToolInstallStore) => {
    const { downloaded } = toolSections(builtIds, catalogue);
    tools.getState().loadSwitches(downloaded.map((tool) => tool.toolId));
  };
  const switchOn = (toolIds: readonly string[]) => {
    if (toolIds.length === 0) return;
    tools.getState().loadSwitches(toolIds);
    const { off, setOff } = tools.getState();
    if (toolIds.some((toolId) => off.includes(toolId)))
      setOff(off.filter((toolId) => !toolIds.includes(toolId)));
  };
  load(install.getState());
  return install.subscribe((state, before) => {
    switchOn(freshInstalls(builtIds, state, before));
    load(state);
  });
}
