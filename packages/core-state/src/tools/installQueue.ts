import { KB_TOOL_INSTALL_STAGE } from '@kitbag/core-native';
import type { StoreApi } from 'zustand/vanilla';

import { configuredStore } from '../configuredStore.ts';
import { findTool, isInstalled } from './catalogue.ts';
import {
  getToolInstallStore,
  INSTALL_START,
  isFinished,
  type InstallStart,
  type ToolInstallStore,
} from './installStore.ts';

export type QueuedInstalls = Pick<
  ToolInstallStore,
  'jobs' | 'install' | 'catalogue'
>;

export type InstallFailed = (toolId: string) => void;

export interface InstallQueueRuntime {
  readonly installs: () => StoreApi<QueuedInstalls>;
}

export interface InstallQueueStore {
  readonly waiting: readonly string[];
  readonly active: string | null;
  readonly enqueue: (
    toolIds: readonly string[],
    onFailed?: InstallFailed,
  ) => void;
}

const DEFAULT_RUNTIME: InstallQueueRuntime = { installs: getToolInstallStore };

function settled(installs: StoreApi<QueuedInstalls>, toolId: string) {
  const done = ({ jobs }: QueuedInstalls) => {
    const job = jobs[toolId];
    return job === undefined || isFinished(job);
  };
  return new Promise<void>((resolve) => {
    if (done(installs.getState())) {
      resolve();
      return;
    }
    const unsubscribe = installs.subscribe((state) => {
      if (!done(state)) return;
      unsubscribe();
      resolve();
    });
  });
}

const FAILED_STARTS: ReadonlySet<InstallStart> = new Set([
  INSTALL_START.unavailable,
  INSTALL_START.requirementFailed,
]);

function alreadyInstalled(installs: StoreApi<QueuedInstalls>, toolId: string) {
  const tool = findTool(installs.getState().catalogue, toolId);
  return tool !== undefined && isInstalled(tool);
}

async function installOne(
  installs: StoreApi<QueuedInstalls>,
  toolId: string,
): Promise<boolean> {
  try {
    const start = await installs.getState().install(toolId);
    if (start !== INSTALL_START.started) return !FAILED_STARTS.has(start);
    await settled(installs, toolId);
    return (
      installs.getState().jobs[toolId]?.stage !== KB_TOOL_INSTALL_STAGE.failed
    );
  } catch {
    return false;
  }
}

const queue = configuredStore<InstallQueueRuntime, InstallQueueStore>(
  'Install queue',
  DEFAULT_RUNTIME,
  ({ installs }, { getState, setState }) => {
    let draining = false;
    const failureHandlers = new Map<string, InstallFailed>();
    const runOne = async (toolId: string) => {
      const onFailed = failureHandlers.get(toolId);
      failureHandlers.delete(toolId);
      if (alreadyInstalled(installs(), toolId)) return;
      if (!(await installOne(installs(), toolId))) onFailed?.(toolId);
    };
    const drain = async () => {
      if (draining) return;
      draining = true;
      for (
        let next = getState().waiting[0];
        next !== undefined;
        next = getState().waiting[0]
      ) {
        setState({ active: next, waiting: getState().waiting.slice(1) });
        await runOne(next);
      }
      setState({ active: null });
      draining = false;
    };
    return {
      waiting: [],
      active: null,
      enqueue: (toolIds, onFailed) => {
        const { waiting, active } = getState();
        const fresh = toolIds.filter(
          (id, at) =>
            id !== active &&
            !waiting.includes(id) &&
            toolIds.indexOf(id) === at,
        );
        if (fresh.length === 0) return;
        if (onFailed !== undefined)
          fresh.forEach((id) => failureHandlers.set(id, onFailed));
        setState({ waiting: [...waiting, ...fresh] });
        void drain();
      },
    };
  },
);

export const createInstallQueueStore = queue.create;
export const getInstallQueueStore = queue.get;
