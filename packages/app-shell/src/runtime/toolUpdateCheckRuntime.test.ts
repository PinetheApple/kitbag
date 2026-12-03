import { KB_TOOL_DOWNLOADS, KB_TOOL_STATUS_CHECK } from '@kitbag/core-native';
import { describe, expect, it, vi } from 'vitest';

const native = vi.hoisted(() => ({
  checkToolStatus: vi.fn(),
  toolDownloads: vi.fn(),
}));

vi.mock('@kitbag/core-native', async (original) => ({
  ...(await original<Record<string, unknown>>()),
  checkToolStatus: native.checkToolStatus,
  toolStartState: () => Promise.resolve({ diedLoading: [], stopped: [] }),
  forgetToolDeaths: () => undefined,
  nativeToolInstaller: () => ({ downloads: native.toolDownloads }),
}));

function settle(): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, 0);
  });
}

describe('toolUpdateCheckRuntime', () => {
  it('fetches nothing at app start, and exactly once when Settings, Tools gains focus', async () => {
    native.toolDownloads.mockResolvedValue(KB_TOOL_DOWNLOADS.on);
    native.checkToolStatus.mockResolvedValue(KB_TOOL_STATUS_CHECK.unchanged);
    await import('./toolBreakerRuntime');
    await import('./toolUpdateCheckRuntime');
    const state = await import('@kitbag/core-state');
    await settle();

    expect(native.checkToolStatus).not.toHaveBeenCalled();

    state.getToolUpdateCheckStore().getState().checkOnFocus();
    await settle();

    expect(native.checkToolStatus).toHaveBeenCalledOnce();
    expect(state.getToolUpdateCheckStore().getState().check).toBe(
      state.UPDATE_CHECK.upToDate,
    );
  });
});
