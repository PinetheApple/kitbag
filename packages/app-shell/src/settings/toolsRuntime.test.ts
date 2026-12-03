import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  downloadsTools: vi.fn<() => boolean>(),
  nativeToolInstaller: vi.fn(),
  configureToolInstall: vi.fn(),
  toolData: {},
}));

vi.mock('@kitbag/core-native', async (original) => ({
  ...(await original<Record<string, unknown>>()),
  downloadsTools: mocks.downloadsTools,
  nativeToolInstaller: mocks.nativeToolInstaller,
}));
vi.mock('@kitbag/core-state', async (original) => ({
  ...(await original<Record<string, unknown>>()),
  configureToolInstall: mocks.configureToolInstall,
  configureToolsPersistence: vi.fn(),
}));
vi.mock('@/home/registry', () => ({
  BUILT_TOOL_IDS: [],
  TOOL_IDS_BEFORE_SWITCH_TRACKING: [],
}));
vi.mock('@/runtime/database', () => ({
  databaseExisted: () => false,
  getDatabase: () => ({ toolData: mocks.toolData }),
}));
vi.mock('@/runtime/storedPreference', () => ({ storedPreference: vi.fn() }));

describe('toolsRuntime', () => {
  beforeEach(() => {
    vi.resetModules();
    vi.clearAllMocks();
  });

  it('hands the native installer to the install store on a download build', async () => {
    const native = {};
    mocks.downloadsTools.mockReturnValue(true);
    mocks.nativeToolInstaller.mockReturnValue(native);

    await import('./toolsRuntime.ts');

    expect(mocks.configureToolInstall).toHaveBeenCalledExactlyOnceWith({
      native,
      toolData: mocks.toolData,
    });
  });

  it('never reaches the native installer on a build without tool downloads', async () => {
    mocks.downloadsTools.mockReturnValue(false);

    await import('./toolsRuntime.ts');

    expect(mocks.nativeToolInstaller).not.toHaveBeenCalled();
    expect(mocks.configureToolInstall).not.toHaveBeenCalled();
  });
});
