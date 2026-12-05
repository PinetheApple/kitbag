// react-test-renderer is deprecated, but it alone exposes host props with no DOM.
/* eslint-disable @typescript-eslint/no-deprecated */
import type { Preferences } from '@kitbag/core-db';
import {
  KB_TOOL_DOWNLOADS,
  type NativeToolInstaller,
  type ToolCatalogue,
} from '@kitbag/core-native';
import { act, createElement } from 'react';
import { create, type ReactTestRenderer } from 'react-test-renderer';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  catalogueTool,
  installedManifest,
} from './catalogueTool.test-helper.ts';
import { toolEnabledKey } from './toolsPreference.ts';

const DOWNLOADED_ID = 'not-a-tool';
const SWITCHED_OFF = 'false';

const native = vi.hoisted(() => ({
  downloads: vi.fn<NativeToolInstaller['downloads']>(),
  setDownloads: vi.fn<NativeToolInstaller['setDownloads']>(),
  catalogue: vi.fn<NativeToolInstaller['catalogue']>(),
  install: vi.fn<NativeToolInstaller['install']>(),
  cancel: vi.fn<NativeToolInstaller['cancel']>(),
  remove: vi.fn<NativeToolInstaller['remove']>(),
  onUpdate: () => () => undefined,
}));

const stored = vi.hoisted(() => new Map<string, string>());
const install = vi.hoisted(() => ({ existed: true }));

const downloadsTools = vi.hoisted(() => vi.fn<() => boolean>());
const nativeToolInstaller = vi.hoisted(() => vi.fn(() => native));

vi.mock('@kitbag/core-native', async (original) => ({
  ...(await original<Record<string, unknown>>()),
  downloadsTools,
  nativeToolInstaller,
}));

vi.mock('@/runtime/database', () => ({
  databaseExisted: () => install.existed,
  getDatabase: () => ({
    preferences: {
      get: (key: string) => stored.get(key),
      set: (key: string, value: string) => {
        stored.set(key, value);
        return Promise.resolve();
      },
    } satisfies Preferences,
    toolData: {
      forTool: () => ({ list: () => Promise.resolve([]) }),
    },
  }),
}));

vi.mock('@/runtime/transportRuntime', () => ({
  metronomeTransport: { active: () => false, release: () => undefined },
}));

const CATALOGUE: ToolCatalogue = {
  hostVersionName: null,
  indexProblem: null,
  highWaterProblem: null,
  tools: [
    catalogueTool(DOWNLOADED_ID, {
      installedVersion: '1.0.2',
      installedManifest: installedManifest(),
    }),
  ],
};

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

let land: (catalogue: ToolCatalogue) => void = () => undefined;

beforeEach(() => {
  vi.resetModules();
  vi.clearAllMocks();
  downloadsTools.mockReturnValue(true);
  install.existed = true;
  native.downloads.mockResolvedValue(KB_TOOL_DOWNLOADS.on);
  native.catalogue.mockReturnValue(
    new Promise((resolve) => {
      land = resolve;
    }),
  );
});

describe('toolsRuntime', () => {
  it('hides a downloaded bundle that shares an id with any compiled-in tool', async () => {
    await import('./toolsRuntime.ts');
    const { getToolInstallStore } = await import('@kitbag/core-state');
    const { BUILT_TOOL_IDS, HOME_TOOL_IDS } = await import('@/home/registry');
    const { findDownloadedTool } = await import('@/tools/toolPaths');
    const shadowing = HOME_TOOL_IDS.map((toolId) =>
      catalogueTool(toolId, {
        installedVersion: '1.0.2',
        installedManifest: installedManifest(),
      }),
    );

    land({ ...CATALOGUE, tools: [...CATALOGUE.tools, ...shadowing] });

    await vi.waitFor(() => {
      expect(getToolInstallStore().getState().catalogue).not.toBeNull();
    });
    const catalogue = getToolInstallStore().getState().catalogue ?? CATALOGUE;
    expect(catalogue.tools.map(({ toolId }) => toolId)).toEqual([
      DOWNLOADED_ID,
    ]);
    for (const toolId of HOME_TOOL_IDS)
      expect(
        findDownloadedTool(catalogue, BUILT_TOOL_IDS, toolId),
      ).toBeUndefined();
  });

  it('has the stored off switches loaded when the catalogue lands', async () => {
    stored.set(toolEnabledKey(DOWNLOADED_ID), SWITCHED_OFF);
    await import('./toolsRuntime.ts');
    const { getToolInstallStore, getToolsStore } =
      await import('@kitbag/core-state');
    const offOnRead: (readonly string[])[] = [];
    getToolInstallStore().subscribe((state, before) => {
      if (before.catalogue === null && state.catalogue !== null)
        offOnRead.push(getToolsStore().getState().off);
    });

    land(CATALOGUE);

    await vi.waitFor(() => {
      expect(offOnRead).toHaveLength(1);
    });
    expect(offOnRead[0]).toContain(DOWNLOADED_ID);
    expect(native.catalogue).toHaveBeenCalledOnce();
    expect(native.install).not.toHaveBeenCalled();
    expect(native.setDownloads).not.toHaveBeenCalled();
  });

  it('reads the tool list once when Home mounts during boot', async () => {
    await import('./toolsRuntime.ts');
    const { getToolInstallStore } = await import('@kitbag/core-state');
    const { useMoreToolsDownloads } =
      await import('@/home/useMoreToolsDownloads');
    function Home() {
      useMoreToolsDownloads();
      return null;
    }
    let home: ReactTestRenderer | undefined;
    await act(async () => {
      home = create(createElement(Home));
      await Promise.resolve();
    });

    land(CATALOGUE);

    await vi.waitFor(() => {
      expect(getToolInstallStore().getState().catalogue).toBe(CATALOGUE);
    });
    expect(native.catalogue).toHaveBeenCalledOnce();
    act(() => {
      home?.unmount();
    });
  });

  it('never reaches the native installer on a build without tool downloads', async () => {
    downloadsTools.mockReturnValue(false);

    await import('./toolsRuntime.ts');

    expect(nativeToolInstaller).not.toHaveBeenCalled();
    expect(native.catalogue).not.toHaveBeenCalled();
  });
});

describe('toolsRuntime on a build without tool downloads', () => {
  beforeEach(() => {
    downloadsTools.mockReturnValue(false);
    stored.clear();
  });

  it('starts a fresh install with only the Metronome on (7f)', async () => {
    install.existed = false;
    await import('./toolsRuntime.ts');
    const { getToolsStore } = await import('@kitbag/core-state');
    const { BUILT_TOOL_IDS, TOOL_ID } = await import('@/home/registry');
    expect(getToolsStore().getState().off).toEqual(
      BUILT_TOOL_IDS.filter((toolId) => toolId !== TOOL_ID.metronome),
    );
  });

  it('shows no tools to download on Home, More tools or the Settings row', async () => {
    await import('./toolsRuntime.ts');
    const { getToolInstallStore } = await import('@kitbag/core-state');
    const { useMoreToolsDownloads } =
      await import('@/home/useMoreToolsDownloads');
    const { moreToolsSubtext } = await import('@/home/subtext');
    const { toolsRowSummary } = await import('./toolsText.ts');
    let offer: ReturnType<typeof useMoreToolsDownloads>['offer'] = null;
    function Home() {
      offer = useMoreToolsDownloads().offer;
      return null;
    }
    let home: ReactTestRenderer | undefined;
    await act(async () => {
      home = create(createElement(Home));
      await Promise.resolve();
    });
    await vi.waitFor(() => {
      expect(getToolInstallStore().getState().catalogue).not.toBeNull();
    });
    const { downloads } = getToolInstallStore().getState();
    expect(offer).toBeNull();
    expect(moreToolsSubtext(0, offer)).toBeNull();
    expect(toolsRowSummary({ on: 1, toDownload: 0 }, downloads)).toBe('1 on');
    expect(native.catalogue).not.toHaveBeenCalled();
    act(() => {
      home?.unmount();
    });
  });
});
