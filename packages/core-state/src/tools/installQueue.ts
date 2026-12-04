import type { StoreApi } from 'zustand/vanilla';

import { configuredStore } from '../configuredStore.ts';
import {
  getToolInstallStore,
  INSTALL_START,
  isFinished,
  type ToolInstallStore,
} from './installStore.ts';

export type QueuedInstalls = Pick<ToolInstallStore, 'jobs' | 'install'>;

export interface InstallQueueRuntime {
  readonly installs: () => StoreApi<QueuedInstalls>;
}

export interface InstallQueueStore {
  readonly waiting: readonly string[];
  readonly active: string | null;
  readonly enqueue: (toolIds: readonly string[]) => void;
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

async function installOne(
  installs: StoreApi<QueuedInstalls>,
  toolId: string,
): Promise<void> {
  try {
    const start = await installs.getState().install(toolId);
    if (start === INSTALL_START.started) await settled(installs, toolId);
  } catch {
    return;
  }
}

const queue = configuredStore<InstallQueueRuntime, InstallQueueStore>(
  'Install queue',
  DEFAULT_RUNTIME,
  ({ installs }, { getState, setState }) => {
    let draining = false;
    const drain = async () => {
      if (draining) return;
      draining = true;
      for (
        let next = getState().waiting[0];
        next !== undefined;
        next = getState().waiting[0]
      ) {
        setState({ active: next, waiting: getState().waiting.slice(1) });
        await installOne(installs(), next);
      }
      setState({ active: null });
      draining = false;
    };
    return {
      waiting: [],
      active: null,
      enqueue: (toolIds) => {
        const { waiting, active } = getState();
        const fresh = toolIds.filter(
          (id, at) =>
            id !== active &&
            !waiting.includes(id) &&
            toolIds.indexOf(id) === at,
        );
        if (fresh.length === 0) return;
        setState({ waiting: [...waiting, ...fresh] });
        void drain();
      },
    };
  },
);

export const createInstallQueueStore = queue.create;
export const getInstallQueueStore = queue.get;
