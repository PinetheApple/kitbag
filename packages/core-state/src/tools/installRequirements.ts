import {
  KB_TOOL_INSTALL_STAGE,
  type ToolCatalogue,
  type ToolInstallUpdate,
} from '@kitbag/core-native';

import {
  findTool,
  isInstalled,
  missingRequirements,
  unavailableRequirements,
} from './catalogue.ts';
import { INSTALL_START, type InstallStart } from './installStart.ts';

export interface RequirementDeps {
  readonly builtIds: readonly string[];
  readonly catalogue: () => Promise<ToolCatalogue | null>;
  readonly start: (toolId: string) => Promise<InstallStart>;
  readonly running: (toolId: string) => boolean;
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

type Outcome =
  | { readonly kind: 'installed' }
  | { readonly kind: 'cancelled' }
  | { readonly kind: 'busy' }
  | { readonly kind: 'failed'; readonly end: ToolInstallUpdate };

const INSTALLED: Outcome = { kind: 'installed' };
const CANCELLED: Outcome = { kind: 'cancelled' };
const BUSY: Outcome = { kind: 'busy' };

interface Chain {
  cancelled: boolean;
  current: string | null;
  owned: boolean;
  stopWaiting: () => void;
}

type Settle = (update: ToolInstallUpdate | null) => void;

interface Wait {
  readonly end: Promise<ToolInstallUpdate | null>;
  readonly heard: () => boolean;
  readonly stop: () => void;
}

type Waiting = Map<string, Set<Settle>>;

const nothing = () => undefined;

function waitFor(waiting: Waiting, toolId: string): Wait {
  let heard = false;
  let resolve: Settle = nothing;
  const end = new Promise<ToolInstallUpdate | null>((done) => {
    resolve = done;
  });
  const settle: Settle = (update) => {
    heard = true;
    resolve(update);
  };
  waiting.set(toolId, (waiting.get(toolId) ?? new Set()).add(settle));
  const stop = () => {
    waiting.get(toolId)?.delete(settle);
    if (waiting.get(toolId)?.size === 0) waiting.delete(toolId);
    resolve(null);
  };
  return { end, heard: () => heard, stop };
}

function terminalWaits() {
  const waiting: Waiting = new Map();
  const next = (toolId: string) => waitFor(waiting, toolId);
  const settle = (update: ToolInstallUpdate) => {
    const settles = waiting.get(update.toolId) ?? [];
    waiting.delete(update.toolId);
    for (const each of settles) each(update);
  };
  return { next, settle };
}

function outcomeOf(end: ToolInstallUpdate | null): Outcome {
  if (end === null || end.stage === KB_TOOL_INSTALL_STAGE.cancelled)
    return CANCELLED;
  if (end.stage === KB_TOOL_INSTALL_STAGE.installed) return INSTALLED;
  return { kind: 'failed', end };
}

function newChain(): Chain {
  return {
    cancelled: false,
    current: null,
    owned: false,
    stopWaiting: nothing,
  };
}

export function createRequirementInstaller(
  deps: RequirementDeps,
): RequirementInstaller {
  const waits = terminalWaits();
  const chains = new Map<string, Chain>();

  const installedNow = async (toolId: string) => {
    const required = findTool(await deps.catalogue(), toolId);
    return required !== undefined && isInstalled(required);
  };

  const afterBusy = async (toolId: string, wait: Wait) => {
    if (wait.heard() || deps.running(toolId)) return outcomeOf(await wait.end);
    wait.stop();
    return (await installedNow(toolId)) ? INSTALLED : BUSY;
  };

  const startWaiting = async (toolId: string, wait: Wait) => {
    try {
      return await deps.start(toolId);
    } catch (error) {
      wait.stop();
      throw error;
    }
  };

  const installOne = async (toolId: string, chain: Chain) => {
    const wait = waits.next(toolId);
    Object.assign(chain, {
      current: toolId,
      owned: false,
      stopWaiting: wait.stop,
    });
    const started = await startWaiting(toolId, wait);
    if (started !== INSTALL_START.started) return afterBusy(toolId, wait);
    chain.owned = true;
    if (chain.cancelled) deps.cancel(toolId);
    return outcomeOf(await wait.end);
  };

  const installEach = async (toolIds: readonly string[], chain: Chain) => {
    for (const toolId of toolIds) {
      const outcome = await installOne(toolId, chain);
      if (chain.cancelled) return CANCELLED;
      if (outcome.kind !== 'installed') return outcome;
    }
    return INSTALLED;
  };

  const startTool = async (toolId: string, chain: Chain) => {
    Object.assign(chain, {
      current: toolId,
      owned: false,
      stopWaiting: nothing,
    });
    const started = await deps.start(toolId);
    if (started === INSTALL_START.started && chain.cancelled)
      deps.cancel(toolId);
    return started;
  };

  const settleChain = (
    toolId: string,
    chain: Chain,
    outcome: Outcome,
    putBack: () => void,
  ) => {
    switch (outcome.kind) {
      case 'installed':
        putBack();
        return startTool(toolId, chain);
      case 'busy':
        putBack();
        return INSTALL_START.busy;
      case 'cancelled':
        deps.drop(toolId);
        return INSTALL_START.cancelled;
      case 'failed':
        deps.fail(toolId, outcome.end);
        return INSTALL_START.requirementFailed;
    }
  };

  const installWithRequirements = async (
    toolId: string,
    missing: readonly string[],
  ) => {
    const putBack = deps.hold(toolId);
    const chain = newChain();
    chains.set(toolId, chain);
    try {
      const outcome = await installEach(missing, chain);
      return await settleChain(toolId, chain, outcome, putBack);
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
    if (catalogue === null) return INSTALL_START.unavailable;
    const tool = findTool(catalogue, toolId);
    if (tool === undefined) return deps.start(toolId);
    if (unavailableRequirements(catalogue, tool, deps.builtIds).length > 0)
      return INSTALL_START.unavailable;
    const missing = missingRequirements(catalogue, tool, deps.builtIds);
    if (missing.length === 0) return deps.start(toolId);
    return installWithRequirements(toolId, missing);
  };

  const cancel = (toolId: string) => {
    const chain = chains.get(toolId);
    if (chain === undefined) return false;
    chain.cancelled = true;
    if (chain.owned && chain.current !== null) deps.cancel(chain.current);
    chain.stopWaiting();
    return true;
  };

  return { install, settle: waits.settle, cancel };
}
