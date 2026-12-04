import { KB_TOOL_INSTALL_STAGE } from '@kitbag/core-native';
import type { StoreApi } from 'zustand/vanilla';

import { toolSections } from './catalogue.ts';
import type { ToolInstallStore } from './installStore.ts';
import type { ToolsStore } from './store.ts';

function onPhoneIds(
  builtIds: readonly string[],
  state: ToolInstallStore,
): readonly string[] {
  return toolSections(builtIds, state.catalogue).downloaded.map(
    (tool) => tool.toolId,
  );
}

function removedTools(
  builtIds: readonly string[],
  state: ToolInstallStore,
  before: ToolInstallStore,
): readonly string[] {
  if (state.catalogue === before.catalogue || state.catalogue === null)
    return [];
  const now = onPhoneIds(builtIds, state);
  return onPhoneIds(builtIds, before).filter((toolId) => !now.includes(toolId));
}

function freshInstalls(
  builtIds: readonly string[],
  state: ToolInstallStore,
  before: ToolInstallStore,
): readonly string[] {
  const installed = KB_TOOL_INSTALL_STAGE.installed;
  const onPhone = onPhoneIds(builtIds, before);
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
  const switchOff = (toolIds: readonly string[]) => {
    const { off, setOff } = tools.getState();
    const added = toolIds.filter((toolId) => !off.includes(toolId));
    if (added.length > 0) setOff([...off, ...added]);
  };
  load(install.getState());
  return install.subscribe((state, before) => {
    switchOff(removedTools(builtIds, state, before));
    switchOn(freshInstalls(builtIds, state, before));
    load(state);
  });
}
