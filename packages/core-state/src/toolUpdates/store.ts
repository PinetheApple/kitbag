import {
  KB_TOOL_DOWNLOADS,
  KB_TOOL_STATUS_CHECK,
  type ToolStatusOutcome,
} from '@kitbag/core-native';

import { configuredStore } from '../configuredStore.ts';

export const UPDATE_CHECK = {
  none: 'none',
  checking: 'checking',
  upToDate: 'upToDate',
  offline: 'offline',
  rejected: 'rejected',
} as const;

export type UpdateCheck = (typeof UPDATE_CHECK)[keyof typeof UPDATE_CHECK];

export interface ToolUpdateCheckRuntime {
  readonly downloads: () => Promise<KB_TOOL_DOWNLOADS>;
  readonly checkStatus: () => Promise<ToolStatusOutcome>;
  readonly afterAccepted: () => Promise<unknown>;
}

export interface ToolUpdateCheckStore {
  readonly check: UpdateCheck;
  readonly newerKitbag: string | null;
  readonly checkOnFocus: () => void;
}

const SHOWN: Readonly<Record<KB_TOOL_STATUS_CHECK, UpdateCheck>> = {
  [KB_TOOL_STATUS_CHECK.accepted]: UPDATE_CHECK.upToDate,
  [KB_TOOL_STATUS_CHECK.unchanged]: UPDATE_CHECK.upToDate,
  [KB_TOOL_STATUS_CHECK.offline]: UPDATE_CHECK.offline,
  [KB_TOOL_STATUS_CHECK.rejected]: UPDATE_CHECK.rejected,
};

const NO_NATIVE: ToolUpdateCheckRuntime = {
  downloads: () => Promise.resolve(KB_TOOL_DOWNLOADS.unasked),
  checkStatus: () =>
    Promise.resolve({
      outcome: KB_TOOL_STATUS_CHECK.offline,
      newerKitbag: null,
    }),
  afterAccepted: () => Promise.resolve(),
};

const updateCheck = configuredStore<
  ToolUpdateCheckRuntime,
  ToolUpdateCheckStore
>(
  'Tool update check',
  NO_NATIVE,
  ({ downloads, checkStatus, afterAccepted }, { getState, setState }) => {
    let running = false;

    const refreshAfterAccepted = async () => {
      try {
        await afterAccepted();
      } catch (error) {
        console.warn(
          '[kitbag] tool catalogue not re-read after a status update',
          error,
        );
      }
    };

    const run = async () => {
      if ((await downloads()) !== KB_TOOL_DOWNLOADS.on) {
        setState({ check: UPDATE_CHECK.none });
        return;
      }
      setState({ check: UPDATE_CHECK.checking });
      const { outcome, newerKitbag } = await checkStatus();
      setState({ check: SHOWN[outcome], newerKitbag });
      if (outcome === KB_TOOL_STATUS_CHECK.accepted)
        await refreshAfterAccepted();
    };

    return {
      check: UPDATE_CHECK.none,
      newerKitbag: null,
      checkOnFocus: () => {
        if (running) return;
        running = true;
        setState({ newerKitbag: null });
        if (getState().check !== UPDATE_CHECK.none)
          setState({ check: UPDATE_CHECK.checking });
        run()
          .catch(() => {
            setState({ check: UPDATE_CHECK.none });
          })
          .finally(() => {
            running = false;
          });
      },
    };
  },
);

export const createToolUpdateCheckStore = updateCheck.create;
export const configureToolUpdateCheck = updateCheck.configure;
export const getToolUpdateCheckStore = updateCheck.get;
