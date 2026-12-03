import type { ToolStartState } from '@kitbag/core-native';

import { configuredStore } from '../configuredStore.ts';

export const TOOL_STRIKES_TO_STOP = 2;

export interface ToolBreakerRuntime {
  readonly startState: () => Promise<ToolStartState>;
  readonly forgetDeaths: (toolId: string) => void;
}

export interface ToolBreakerStore {
  readonly strikes: Readonly<Record<string, number>>;
  readonly stopped: readonly string[];
  readonly diedLoading: readonly string[];
  readonly strike: (toolId: string) => void;
  readonly reset: (toolId: string) => void;
}

const NO_NATIVE: ToolBreakerRuntime = {
  startState: () => Promise.resolve({ diedLoading: [], stopped: [] }),
  forgetDeaths: () => undefined,
};

function without<T>(
  record: Readonly<Record<string, T>>,
  key: string,
): Readonly<Record<string, T>> {
  return Object.fromEntries(Object.entries(record).filter(([k]) => k !== key));
}

function union(
  ids: readonly string[],
  more: readonly string[],
): readonly string[] {
  return [...ids, ...more.filter((id) => !ids.includes(id))];
}

const breaker = configuredStore<ToolBreakerRuntime, ToolBreakerStore>(
  'Tool breaker',
  NO_NATIVE,
  ({ startState, forgetDeaths }, { getState, setState }) => {
    Promise.resolve()
      .then(startState)
      .then(
        (start) => {
          const { stopped, diedLoading } = getState();
          setState({
            stopped: union(stopped, start.stopped),
            diedLoading: union(diedLoading, start.diedLoading),
          });
        },
        () => undefined,
      );
    return {
      strikes: {},
      stopped: [],
      diedLoading: [],
      strike: (toolId) => {
        const { strikes, stopped } = getState();
        const count = (strikes[toolId] ?? 0) + 1;
        const stops = count >= TOOL_STRIKES_TO_STOP;
        setState({
          strikes: { ...strikes, [toolId]: count },
          stopped: stops ? union(stopped, [toolId]) : stopped,
        });
      },
      reset: (toolId) => {
        forgetDeaths(toolId);
        const { strikes, stopped, diedLoading } = getState();
        setState({
          strikes: without(strikes, toolId),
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
