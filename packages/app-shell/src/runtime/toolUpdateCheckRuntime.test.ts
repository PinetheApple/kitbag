import { KB_TOOL_DOWNLOADS, KB_TOOL_STATUS_CHECK } from '@kitbag/core-native';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const native = vi.hoisted(() => ({
  downloadsTools: vi.fn<() => boolean>(),
  checkToolStatus: vi.fn(),
  toolDownloads: vi.fn(),
  nativeToolInstaller: vi.fn(),
}));

vi.mock('@kitbag/core-native', async (original) => ({
  ...(await original<Record<string, unknown>>()),
  downloadsTools: native.downloadsTools,
  checkToolStatus: native.checkToolStatus,
  toolStartState: () => Promise.resolve({ diedLoading: [], stopped: [] }),
  forgetToolDeaths: () => undefined,
  nativeToolInstaller: native.nativeToolInstaller,
}));

function settle(): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, 0);
  });
}

describe('toolUpdateCheckRuntime', () => {
  beforeEach(() => {
    vi.resetModules();
    vi.clearAllMocks();
    native.nativeToolInstaller.mockReturnValue({
      downloads: native.toolDownloads,
    });
    native.toolDownloads.mockResolvedValue(KB_TOOL_DOWNLOADS.on);
    native.checkToolStatus.mockResolvedValue({
      outcome: KB_TOOL_STATUS_CHECK.unchanged,
      newerKitbag: null,
    });
  });

  it('fetches nothing at app start, and exactly once when Settings, Tools gains focus', async () => {
    native.downloadsTools.mockReturnValue(true);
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

  it('never reaches the tools module on a build without tool downloads', async () => {
    native.downloadsTools.mockReturnValue(false);
    await import('./toolBreakerRuntime');
    await import('./toolUpdateCheckRuntime');
    const state = await import('@kitbag/core-state');

    state.getToolUpdateCheckStore().getState().checkOnFocus();
    await settle();

    expect(native.nativeToolInstaller).not.toHaveBeenCalled();
    expect(native.checkToolStatus).not.toHaveBeenCalled();
    expect(state.getToolUpdateCheckStore().getState().check).toBe(
      state.UPDATE_CHECK.none,
    );
  });
});
