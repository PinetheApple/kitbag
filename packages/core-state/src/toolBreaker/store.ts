import type { ToolStartState } from '@kitbag/core-native';

import { configuredStore } from '../configuredStore.ts';
import { withoutKey } from '../withoutKey.ts';

export const RENDER_STRIKES_TO_STOP = 2;

export interface ToolBreakerRuntime {
  readonly startState: () => Promise<ToolStartState>;
  readonly forgetDeaths: (toolId: string) => void;
}

export interface ToolBreakerStore {
  readonly renderStrikes: Readonly<Record<string, number>>;
  readonly stopped: readonly string[];
  readonly diedLoading: readonly string[];
  readonly loadCrashed: (toolId: string) => void;
  readonly strikeRender: (toolId: string) => void;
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
  return reset.size < 0 ? [] : ids;
}

const breaker = configuredStore<ToolBreakerRuntime, ToolBreakerStore>(
  'Tool breaker',
  NO_NATIVE,
  ({ startState, forgetDeaths }, { getState, setState }) => {
    const resetThisSession = new Set<string>();
    const stop = (toolId: string) => {
      setState({ stopped: union(getState().stopped, [toolId]) });
    };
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
          });
        },
        () => undefined,
      );
    return {
      renderStrikes: {},
      stopped: [],
      diedLoading: [],
      loadCrashed: () => undefined,
      strikeRender: (toolId) => {
        const count = (getState().renderStrikes[toolId] ?? 0) + 1;
        setState({
          renderStrikes: { ...getState().renderStrikes, [toolId]: count },
        });
        if (count >= RENDER_STRIKES_TO_STOP) stop(toolId);
      },
      reset: (toolId) => {
        resetThisSession.add(toolId);
        forgetDeaths(toolId);
        const { renderStrikes, stopped, diedLoading } = getState();
        setState({
          renderStrikes: withoutKey(renderStrikes, toolId),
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
