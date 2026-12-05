import type { CodegenTypes } from 'react-native';
import { beforeEach, expect, expectTypeOf, it, vi } from 'vitest';

import {
  KB_TOOL_DOWNLOADS,
  KB_TOOL_INSTALL_STAGE,
  KB_TOOL_LIFECYCLE,
  KB_TOOL_REJECTION,
  KB_TOOL_STATUS_CHECK,
} from './generated/nativeConstants.gen.ts';
import type {
  ToolCatalogue,
  ToolCatalogueTool,
  ToolInstalledManifest,
  ToolInstallEvent,
} from './NativeKitbagTools';
import type { ToolInstallUpdate } from './toolInstaller.ts';

const remove = vi.fn();
const tools = vi.hoisted(() => ({
  toolDownloads: vi.fn(),
  setToolDownloads: vi.fn(),
  toolCatalogue: vi.fn(),
  installTool: vi.fn(),
  cancelToolInstall: vi.fn(),
  removeTool: vi.fn(),
  installBundledTool: vi.fn(),
  onToolInstall: vi.fn(),
  checkToolStatus: vi.fn(),
}));

vi.mock('./NativeKitbagTools', () => ({ getKitbagTools: () => tools }));

const {
  checkToolStatus,
  installBundledTool,
  nativeToolInstaller,
  toolLifecycle,
} = await import('./toolInstaller.ts');

const NEWER_KITBAG = '0.32.0';

const EVENT: ToolInstallEvent = {
  toolId: 'chords',
  stage: KB_TOOL_INSTALL_STAGE.failed,
  receivedBytes: 0,
  totalBytes: 0,
  attempt: 0,
  failure: KB_TOOL_REJECTION.offline,
  detail: null,
  neededBytes: 0,
  freeBytes: 0,
};

const INSTALLED: ToolInstalledManifest = {
  name: 'Chords and scales',
  icon: 'chords',
  summary: null,
  routes: ['/t/chords', '/t/chords/scale/[id]'],
  homeTile: { label: 'Chords', route: '/t/chords' },
  requires: ['drone'],
  capabilities: [],
  unpackedBytes: 196608,
  builtWith: '0.101.0',
  changelog: null,
};

const TOOL: ToolCatalogueTool = {
  toolId: 'chords',
  name: 'Chords and scales',
  icon: 'chords',
  summary: null,
  version: '1.0.0',
  sizeBytes: 198431,
  capabilities: [],
  unpackedBytes: 196608,
  requires: ['drone'],
  installedVersion: '1.0.0',
  installedManifestSha256: 'a'.repeat(64),
  installedBytes: 198431,
  installedProblem: null,
  highWaterVersion: '1.0.0',
  installedManifest: INSTALLED,
};

let native: ((event: ToolInstallEvent) => void) | undefined;

beforeEach(() => {
  vi.clearAllMocks();
  native = undefined;
  tools.onToolInstall.mockImplementation(
    (listener: (event: ToolInstallEvent) => void) => {
      native = listener;
      return { remove };
    },
  );
});

it('asks native to install with only the id and the older-build choice', async () => {
  tools.installTool.mockResolvedValue(true);

  await expect(nativeToolInstaller().install('chords', true)).resolves.toBe(
    true,
  );

  expect(tools.installTool).toHaveBeenCalledExactlyOnceWith('chords', true);
});

it('reads the downloads switch as a generated state and refuses an unknown one', async () => {
  tools.toolDownloads.mockResolvedValueOnce(KB_TOOL_DOWNLOADS.off);
  tools.toolDownloads.mockResolvedValueOnce('maybe');

  await expect(nativeToolInstaller().downloads()).resolves.toBe(
    KB_TOOL_DOWNLOADS.off,
  );
  await expect(nativeToolInstaller().downloads()).rejects.toThrow('maybe');
});

it('passes known install events on, drops unknown ones, and unsubscribes', () => {
  const listener = vi.fn<(update: ToolInstallUpdate) => void>();
  const unsubscribe = nativeToolInstaller().onUpdate(listener);

  native?.(EVENT);
  native?.({ ...EVENT, stage: 'TOOL_STAGE_DANCING' });
  native?.({ ...EVENT, failure: 'E_TOOL_GREMLINS' });
  unsubscribe();

  expect(listener).toHaveBeenCalledExactlyOnceWith(EVENT);
  expect(remove).toHaveBeenCalledOnce();
});

it('types the installed manifest as the catalogue lane expects', () => {
  expectTypeOf<ToolInstalledManifest>().toEqualTypeOf<
    Readonly<{
      name: string;
      icon: string;
      summary: string | null;
      routes: readonly string[];
      homeTile: Readonly<{ label: string; route: string }> | null;
      requires: readonly string[];
      capabilities: readonly string[];
      unpackedBytes: CodegenTypes.Double;
      builtWith: string;
      changelog: string | null;
    }>
  >();
  expectTypeOf<
    Pick<ToolCatalogueTool, 'installedManifest' | 'unpackedBytes' | 'requires'>
  >().toEqualTypeOf<
    Readonly<{
      installedManifest: ToolInstalledManifest | null;
      unpackedBytes: CodegenTypes.Double;
      requires: readonly string[];
    }>
  >();
});

it('passes the catalogue through with each tool’s installed manifest, or null', async () => {
  const catalogue: ToolCatalogue = {
    hostVersionName: '0.101.0',
    indexProblem: null,
    highWaterProblem: null,
    tools: [TOOL, { ...TOOL, toolId: 'drone', installedManifest: null }],
  };
  tools.toolCatalogue.mockResolvedValue(catalogue);

  const read = await nativeToolInstaller().catalogue();

  expect(read.tools.map((tool) => tool.installedManifest)).toEqual([
    INSTALLED,
    null,
  ]);
  expect(read.tools[0]).toMatchObject({
    unpackedBytes: 196608,
    requires: ['drone'],
  });
});

it('reads a tool’s lifecycle as a generated state, or null when it has none', () => {
  const withdrawn = {
    ...TOOL,
    lifecycle: KB_TOOL_LIFECYCLE.withdrawn,
    replacementAvailable: true,
  };

  expect(toolLifecycle(withdrawn)).toEqual({
    state: KB_TOOL_LIFECYCLE.withdrawn,
    replacementAvailable: true,
  });
  expect(
    toolLifecycle({ ...TOOL, lifecycle: KB_TOOL_LIFECYCLE.pausedByKitbag }),
  ).toEqual({
    state: KB_TOOL_LIFECYCLE.pausedByKitbag,
    replacementAvailable: false,
  });
  expect(toolLifecycle(TOOL)).toBeNull();
  expect(toolLifecycle({ ...TOOL, lifecycle: null })).toBeNull();
  expect(
    toolLifecycle({ ...TOOL, lifecycle: 'TOOL_LIFECYCLE_NAPPING' }),
  ).toBeNull();
});

it('reads a status check as a generated outcome with the newer Kitbag, and refuses an unknown outcome', async () => {
  tools.checkToolStatus.mockResolvedValueOnce({
    outcome: KB_TOOL_STATUS_CHECK.rejected,
    newerKitbag: NEWER_KITBAG,
  });
  tools.checkToolStatus.mockResolvedValueOnce({
    outcome: KB_TOOL_STATUS_CHECK.unchanged,
    newerKitbag: null,
  });
  tools.checkToolStatus.mockResolvedValueOnce({
    outcome: 'TOOL_STATUS_CHECK_MAYBE',
    newerKitbag: NEWER_KITBAG,
  });

  await expect(checkToolStatus()).resolves.toEqual({
    outcome: KB_TOOL_STATUS_CHECK.rejected,
    newerKitbag: NEWER_KITBAG,
  });
  await expect(checkToolStatus()).resolves.toEqual({
    outcome: KB_TOOL_STATUS_CHECK.unchanged,
    newerKitbag: null,
  });
  await expect(checkToolStatus()).rejects.toThrow('TOOL_STATUS_CHECK_MAYBE');
  expect(tools.checkToolStatus).toHaveBeenCalledTimes(3);
});

function nativeRejection(code: string): Error {
  return Object.assign(new Error(code), { code });
}

it('installs a bundled copy with only the id and resolves no failure', async () => {
  tools.installBundledTool.mockResolvedValue(undefined);

  await expect(installBundledTool('tuner')).resolves.toBeNull();

  expect(tools.installBundledTool).toHaveBeenCalledExactlyOnceWith('tuner');
});

it('resolves a bundled install refusal as its generated code', async () => {
  tools.installBundledTool.mockRejectedValueOnce(
    nativeRejection(KB_TOOL_REJECTION.notBundled),
  );
  tools.installBundledTool.mockRejectedValueOnce(
    nativeRejection(KB_TOOL_REJECTION.signature),
  );

  await expect(installBundledTool('tuner')).resolves.toBe(
    KB_TOOL_REJECTION.notBundled,
  );
  await expect(installBundledTool('tuner')).resolves.toBe(
    KB_TOOL_REJECTION.signature,
  );
});

it('rethrows a bundled install failure that carries no known code', async () => {
  const unknown = nativeRejection('E_TOOL_GREMLINS');
  tools.installBundledTool.mockRejectedValueOnce(unknown);
  tools.installBundledTool.mockRejectedValueOnce(new Error('torn down'));

  await expect(installBundledTool('tuner')).rejects.toBe(unknown);
  await expect(installBundledTool('tuner')).rejects.toThrow('torn down');
});
