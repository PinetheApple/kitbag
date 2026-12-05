import { KB_TOOL_REJECTION, type ToolCatalogue } from '@kitbag/core-native';
import {
  createToolBridgeStore,
  type ToolBridgeRuntime,
  type ToolInstallStore,
  type ToolsStore,
} from '@kitbag/core-state';
import { describe, expect, it, vi } from 'vitest';
import { createStore } from 'zustand/vanilla';

import {
  catalogue,
  catalogueTool,
} from '../settings/catalogueTool.test-helper.ts';
import { bridgeOnStart } from './bridgeOnStart.ts';

const CONVERTED = 'recorder';
const NOT_HAD = 'count';

type Installs = Pick<ToolInstallStore, 'catalogue' | 'data' | 'refresh'>;

function setUp(
  bridged: readonly string[],
  read: ToolCatalogue = catalogue(catalogueTool(CONVERTED), [
    catalogueTool(NOT_HAD),
  ]),
) {
  const refresh = vi.fn<Installs['refresh']>(() => {
    installs.setState({ catalogue: read });
    return Promise.resolve(true);
  });
  const installs = createStore<Installs>(() => ({
    catalogue: null,
    data: {},
    refresh,
  }));
  const done = new Set<string>();
  const installBundled = vi
    .fn<ToolBridgeRuntime['installBundled']>()
    .mockResolvedValue(null);
  const bridge = createToolBridgeStore({
    persistence: {
      isDone: (toolId) => done.has(toolId),
      markDone: (toolId) => {
        done.add(toolId);
      },
      loadCards: () => ({ notice: [], fallback: [], dismissed: [] }),
      saveCards: () => undefined,
    },
    installBundled,
  });
  const storedSwitch: ToolsStore['storedSwitch'] = (toolId) =>
    toolId === CONVERTED ? true : undefined;
  const start = (upgrading = true) =>
    bridgeOnStart({
      bridged,
      upgrading: () => upgrading,
      installs,
      tools: { getState: () => ({ storedSwitch, freshInstall: false }) },
      bridge,
    });
  return { installs, refresh, done, installBundled, bridge, start };
}

describe('bridgeOnStart', () => {
  it('installs a bridged tool the user had from the bundled copy, then reads the catalogue again', async () => {
    const { start, installBundled, refresh, bridge } = setUp([
      CONVERTED,
      NOT_HAD,
    ]);

    await start();

    expect(installBundled.mock.calls).toEqual([[CONVERTED]]);
    expect(refresh).toHaveBeenCalledTimes(2);
    expect(bridge.getState().cards.notice).toEqual([CONVERTED]);
  });

  it('only reads the catalogue while no tool is bridged', async () => {
    const { start, installBundled, refresh } = setUp([]);

    await start();

    expect(installBundled).not.toHaveBeenCalled();
    expect(refresh).toHaveBeenCalledOnce();
  });

  it('installs nothing for a fresh install', async () => {
    const { start, installBundled, done } = setUp([CONVERTED]);

    await start(false);

    expect(installBundled).not.toHaveBeenCalled();
    expect([...done]).toEqual([CONVERTED]);
  });

  it('remembers a fresh install even when the first catalogue read fails', async () => {
    const first = setUp([CONVERTED]);
    first.refresh.mockResolvedValue(false);
    await first.start(false);

    const next = setUp([CONVERTED]);
    first.done.forEach((toolId) => next.done.add(toolId));
    await next.start(true);

    expect(next.installBundled).not.toHaveBeenCalled();
  });

  it('marks a bridged tool done when a later catalogue shows it installed', async () => {
    const { start, installs, installBundled, done } = setUp([CONVERTED]);
    installBundled.mockResolvedValue(KB_TOOL_REJECTION.io);
    await start();
    expect([...done]).toEqual([]);

    installs.setState({
      catalogue: catalogue(
        catalogueTool(CONVERTED, { installedVersion: '1.0.0' }),
      ),
    });

    expect([...done]).toEqual([CONVERTED]);
  });
});
