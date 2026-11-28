// react-test-renderer is deprecated, but it alone runs effects with no DOM.
/* eslint-disable @typescript-eslint/no-deprecated */
import type { ToolData } from '@kitbag/core-db';
import {
  KB_TOOL_DOWNLOADS,
  type NativeToolInstaller,
} from '@kitbag/core-native';
import {
  configureToolInstall,
  DOWNLOAD_OFFER,
  getToolInstallStore,
} from '@kitbag/core-state';
import { act, createElement } from 'react';
import { create, type ReactTestRenderer } from 'react-test-renderer';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { catalogueTool } from '../settings/catalogueTool.test-helper.ts';
import { moreToolsSubtext } from './subtext.ts';
import { useMoreToolsDownloads } from './useMoreToolsDownloads.ts';

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const TOOLS = [
  catalogueTool('recorder', { name: 'Practice recorder' }),
  catalogueTool('trainer', { name: 'Intonation trainer' }),
  catalogueTool('clicks', { name: 'Click trainers' }),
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

function Probe() {
  seen = useMoreToolsDownloads();
  return null;
}

async function mount(
  downloads: KB_TOOL_DOWNLOADS,
  indexProblem: string | null = null,
): Promise<void> {
  native.downloads.mockResolvedValue(downloads);
  native.catalogue.mockResolvedValue({
    hostVersionName: '0.31.0',
    indexProblem,
    highWaterProblem: null,
    tools: TOOLS,
  });
  await act(async () => {
    mounted = create(createElement(Probe));
    await Promise.resolve();
  });
}

const offered = () =>
  seen?.offer === null || seen?.offer === undefined
    ? null
    : { kind: seen.offer.kind, tools: seen.offer.tools.map((t) => t.toolId) };

afterEach(() => {
  act(() => {
    mounted?.unmount();
  });
  getToolInstallStore().setState({ catalogue: null, downloads: null });
});

describe('More tools download offer', () => {
  it('reads the catalogue when Home opens and lists what can be downloaded', async () => {
    await mount(KB_TOOL_DOWNLOADS.on);
    expect(native.catalogue).toHaveBeenCalled();
    expect(offered()).toEqual({
      kind: DOWNLOAD_OFFER.list,
      tools: ['recorder', 'trainer', 'clicks'],
    });
    expect(moreToolsSubtext(1, seen?.offer ?? null)).toBe(
      '1 tool · 3 to download',
    );
  });

  it('only counts them while downloads are off', async () => {
    await mount(KB_TOOL_DOWNLOADS.off);
    expect(offered()?.kind).toBe(DOWNLOAD_OFFER.off);
  });

  it('offers nothing when the index cannot be read', async () => {
    await mount(KB_TOOL_DOWNLOADS.on, 'index');
    expect(seen?.offer).toBeNull();
  });
});
