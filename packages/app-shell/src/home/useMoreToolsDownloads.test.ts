// react-test-renderer is deprecated, but it alone runs effects with no DOM.
/* eslint-disable @typescript-eslint/no-deprecated */
import type { ToolData } from '@kitbag/core-db';
import {
  KB_TOOL_DOWNLOADS,
  type NativeToolInstaller,
  type ToolCatalogueTool,
} from '@kitbag/core-native';
import { configureToolInstall, getToolInstallStore } from '@kitbag/core-state';
import { act, createElement } from 'react';
import { create, type ReactTestRenderer } from 'react-test-renderer';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { useMoreToolsDownloads } from './useMoreToolsDownloads.ts';

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

function tool(toolId: string, name: string): ToolCatalogueTool {
  return {
    toolId,
    name,
    icon: null,
    summary: null,
    version: '1.0.0',
    sizeBytes: 1000,
    capabilities: [],
    installedVersion: null,
    installedManifestSha256: null,
    installedBytes: 0,
    installedProblem: null,
    highWaterVersion: null,
  };
}

const TOOLS = [
  tool('recorder', 'Practice recorder'),
  tool('trainer', 'Intonation trainer'),
  tool('clicks', 'Click trainers'),
];

const native = {
  downloads: vi.fn<NativeToolInstaller['downloads']>(),
  setDownloads: vi.fn<NativeToolInstaller['setDownloads']>(),
  catalogue: vi.fn<NativeToolInstaller['catalogue']>(),
  install: vi.fn<NativeToolInstaller['install']>(),
  cancel: vi.fn<NativeToolInstaller['cancel']>(),
  remove: vi.fn<NativeToolInstaller['remove']>(),
  onUpdate: () => () => undefined,
} satisfies NativeToolInstaller;

configureToolInstall({
  native,
  toolData: {
    forTool: () => ({ list: () => Promise.resolve([]) }) as unknown as ToolData,
  },
});

let seen: ReturnType<typeof useMoreToolsDownloads> | undefined;
let mounted: ReactTestRenderer | undefined;

function Probe({ hidden }: { readonly hidden: number }) {
  seen = useMoreToolsDownloads(hidden);
  return null;
}

async function subtitle(
  hidden: number,
  downloads: KB_TOOL_DOWNLOADS,
  indexProblem: string | null = null,
): Promise<string | null | undefined> {
  native.downloads.mockResolvedValue(downloads);
  native.catalogue.mockResolvedValue({
    hostVersionName: '0.31.0',
    indexProblem,
    highWaterProblem: null,
    tools: TOOLS,
  });
  await act(async () => {
    mounted = create(createElement(Probe, { hidden }));
    await Promise.resolve();
  });
  return seen?.subtitle;
}

afterEach(() => {
  act(() => {
    mounted?.unmount();
  });
  getToolInstallStore().setState({ catalogue: null, downloads: null });
});

describe('More tools download offer', () => {
  it('reads the catalogue when Home opens and counts what can be downloaded', async () => {
    expect(await subtitle(1, KB_TOOL_DOWNLOADS.on)).toBe(
      '1 tool · 3 to download',
    );
    expect(native.catalogue).toHaveBeenCalled();
  });

  it('names the first tools to download on a fresh install', async () => {
    expect(await subtitle(0, KB_TOOL_DOWNLOADS.unasked)).toBe(
      '3 tools to download · Practice recorder, Intonation trainer and more',
    );
  });

  it('drops the download count while downloads are off', async () => {
    expect(await subtitle(1, KB_TOOL_DOWNLOADS.off)).toBe('1 tool');
    expect(seen?.offer?.tools).toHaveLength(3);
  });

  it('has no row when the index cannot be read and nothing is hidden', async () => {
    expect(await subtitle(0, KB_TOOL_DOWNLOADS.on, 'index')).toBeNull();
    expect(seen?.offer).toBeNull();
  });
});
