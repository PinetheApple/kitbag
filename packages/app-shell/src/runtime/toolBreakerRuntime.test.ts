import { beforeEach, describe, expect, it, vi } from 'vitest';

const ID = 'drone';
const native = vi.hoisted(() => ({
  downloadsTools: vi.fn<() => boolean>(),
  toolStartState: vi.fn(),
  forgetToolDeaths: vi.fn<(id: string) => void>(),
}));

vi.mock('@kitbag/core-native', async (original) => ({
  ...(await original<Record<string, unknown>>()),
  ...native,
}));

function settle(): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, 0);
  });
}

describe('toolBreakerRuntime', () => {
  beforeEach(() => {
    vi.resetModules();
    vi.clearAllMocks();
    native.toolStartState.mockResolvedValue({
      diedLoading: [ID],
      stopped: [ID],
    });
  });

  it('stops what native stopped, and a switch back on forgets its deaths', async () => {
    native.downloadsTools.mockReturnValue(true);
    await import('./toolBreakerRuntime');
    const state = await import('@kitbag/core-state');
    await settle();
    const breaker = state.getToolBreakerStore();
    expect(breaker.getState().stopped).toEqual([ID]);

    state.getToolsStore().getState().setOff([ID]);
    state.getToolsStore().getState().setOff([]);

    expect(breaker.getState().stopped).toEqual([]);
    expect(native.forgetToolDeaths).toHaveBeenCalledWith(ID);
  });

  it('never reaches the tools module on a build without tool downloads', async () => {
    native.downloadsTools.mockReturnValue(false);
    await import('./toolBreakerRuntime');
    const state = await import('@kitbag/core-state');
    await settle();

    state.getToolsStore().getState().setOff([ID]);
    state.getToolsStore().getState().setOff([]);

    expect(state.getToolBreakerStore().getState().stopped).toEqual([]);
    expect(native.toolStartState).not.toHaveBeenCalled();
    expect(native.forgetToolDeaths).not.toHaveBeenCalled();
  });
});
