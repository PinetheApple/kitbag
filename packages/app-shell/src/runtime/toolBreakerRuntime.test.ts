import { describe, expect, it, vi } from 'vitest';

const ID = 'drone';
const forgetToolDeaths = vi.hoisted(() => vi.fn<(id: string) => void>());

vi.mock('@kitbag/core-native', async (original) => ({
  ...(await original<Record<string, unknown>>()),
  toolStartState: () => Promise.resolve({ diedLoading: [ID], stopped: [ID] }),
  forgetToolDeaths,
}));

function settle(): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, 0);
  });
}

describe('toolBreakerRuntime', () => {
  it('stops what native stopped, and a switch back on forgets its deaths', async () => {
    await import('./toolBreakerRuntime');
    const state = await import('@kitbag/core-state');
    await settle();
    const breaker = state.getToolBreakerStore();
    expect(breaker.getState().stopped).toEqual([ID]);

    state.getToolsStore().getState().setOff([ID]);
    state.getToolsStore().getState().setOff([]);

    expect(breaker.getState().stopped).toEqual([]);
    expect(forgetToolDeaths).toHaveBeenCalledWith(ID);
  });
});
