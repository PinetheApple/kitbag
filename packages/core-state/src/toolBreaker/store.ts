import type { ToolStartState } from '@kitbag/core-native';

import { configuredStore } from '../configuredStore.ts';

export interface ToolBreakerRuntime {
  readonly startState: () => Promise<ToolStartState>;
  readonly forgetDeaths: (toolId: string) => void;
}

export interface ToolBreakerStore {
  readonly stopped: readonly string[];
  readonly diedLoading: readonly string[];
  readonly loaded: boolean;
  readonly loadCrashed: (toolId: string) => void;
  readonly reset: (toolId: string) => void;
}

const NO_NATIVE: ToolBreakerRuntime = {
  startState: () => Promise.resolve({ diedLoading: [], stopped: [] }),
  forgetDeaths: () => undefined,
};

function union(
  ids: readonly string[],
  more: readonly string[],
): readonly string[] {
  return [...ids, ...more.filter((id) => !ids.includes(id))];
}

function unlessReset(
  ids: readonly string[],
  reset: ReadonlySet<string>,
): readonly string[] {
  return ids.filter((id) => !reset.has(id));
}

const breaker = configuredStore<ToolBreakerRuntime, ToolBreakerStore>(
  'Tool breaker',
  NO_NATIVE,
  ({ startState, forgetDeaths }, { getState, setState }) => {
    const resetThisSession = new Set<string>();
    Promise.resolve()
      .then(startState)
      .then(
        (start) => {
          const { stopped, diedLoading } = getState();
          setState({
            stopped: union(
              stopped,
              unlessReset(start.stopped, resetThisSession),
            ),
            diedLoading: union(
              diedLoading,
              unlessReset(start.diedLoading, resetThisSession),
            ),
            loaded: true,
          });
        },
        () => {
          setState({ loaded: true });
        },
      );
    return {
      stopped: [],
      diedLoading: [],
      loaded: false,
      loadCrashed: (toolId) => {
        setState({ stopped: union(getState().stopped, [toolId]) });
      },
      reset: (toolId) => {
        resetThisSession.add(toolId);
        forgetDeaths(toolId);
        const { stopped, diedLoading } = getState();
        setState({
          stopped: stopped.filter((id) => id !== toolId),
          diedLoading: diedLoading.filter((id) => id !== toolId),
        });
      },
    };
  },
);

export const createToolBreakerStore = breaker.create;
export const configureToolBreaker = breaker.configure;
export const getToolBreakerStore = breaker.get;
