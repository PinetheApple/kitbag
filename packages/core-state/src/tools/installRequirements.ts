import {
  KB_TOOL_INSTALL_STAGE,
  type ToolCatalogue,
  type ToolInstallUpdate,
} from '@kitbag/core-native';

import {
  findTool,
  missingRequirements,
  unavailableRequirements,
} from './catalogue.ts';
import { INSTALL_START, type InstallStart } from './installStart.ts';

export interface RequirementDeps {
  readonly builtIds: readonly string[];
  readonly catalogue: () => Promise<ToolCatalogue | null>;
  readonly start: (toolId: string) => Promise<InstallStart>;
  readonly hold: (toolId: string) => () => void;
  readonly drop: (toolId: string) => void;
  readonly fail: (toolId: string, update: ToolInstallUpdate) => void;
  readonly cancel: (toolId: string) => void;
}

export interface RequirementInstaller {
  readonly install: (toolId: string) => Promise<InstallStart>;
  readonly settle: (update: ToolInstallUpdate) => void;
  readonly cancel: (toolId: string) => boolean;
}

interface Chain {
  cancelled: boolean;
  current: string | null;
}

type Settle = (update: ToolInstallUpdate) => void;

function terminalWaits() {
  const waiting = new Map<string, Settle[]>();
  return {
    next: (toolId: string) =>
      new Promise<ToolInstallUpdate>((resolve) => {
        waiting.set(toolId, [...(waiting.get(toolId) ?? []), resolve]);
      }),
    settle: (update: ToolInstallUpdate) => {
      const settles = waiting.get(update.toolId) ?? [];
      waiting.delete(update.toolId);
      for (const settle of settles) settle(update);
    },
  };
}

export function createRequirementInstaller(
  deps: RequirementDeps,
): RequirementInstaller {
  const waits = terminalWaits();
  const chains = new Map<string, Chain>();

  const installOne = async (toolId: string, chain: Chain) => {
    chain.current = toolId;
    const end = waits.next(toolId);
    await deps.start(toolId);
    if (chain.cancelled) deps.cancel(toolId);
    return end;
  };

  const installEach = async (toolIds: readonly string[], chain: Chain) => {
    for (const toolId of toolIds) {
      if (chain.cancelled) return null;
      const end = await installOne(toolId, chain);
      if (end.stage !== KB_TOOL_INSTALL_STAGE.installed) return end;
    }
    return null;
  };

  const stop = (toolId: string, end: ToolInstallUpdate | null) => {
    if (end === null || end.stage === KB_TOOL_INSTALL_STAGE.cancelled) {
      deps.drop(toolId);
      return INSTALL_START.cancelled;
    }
    deps.fail(toolId, end);
    return INSTALL_START.requirementFailed;
  };

  const installAfter = async (toolId: string, missing: readonly string[]) => {
    const putBack = deps.hold(toolId);
    const chain: Chain = { cancelled: false, current: null };
    chains.set(toolId, chain);
    try {
      const end = await installEach(missing, chain);
      if (end !== null || chain.cancelled) return stop(toolId, end);
      putBack();
      return await deps.start(toolId);
    } catch (error) {
      putBack();
      throw error;
    } finally {
      chains.delete(toolId);
    }
  };

  const install = async (toolId: string): Promise<InstallStart> => {
    const catalogue = await deps.catalogue();
    if (chains.has(toolId)) return INSTALL_START.busy;
    const tool = findTool(catalogue, toolId);
    if (tool === undefined) return deps.start(toolId);
    if (unavailableRequirements(catalogue, tool, deps.builtIds).length > 0)
      return INSTALL_START.unavailable;
    const missing = missingRequirements(catalogue, tool, deps.builtIds);
    if (missing.length === 0) return deps.start(toolId);
    return installAfter(toolId, missing);
  };

  const cancel = (toolId: string) => {
    const chain = chains.get(toolId);
    if (chain === undefined) return false;
    chain.cancelled = true;
    if (chain.current !== null) deps.cancel(chain.current);
    return true;
  };

  return { install, settle: waits.settle, cancel };
}
