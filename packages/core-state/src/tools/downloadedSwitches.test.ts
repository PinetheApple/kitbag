import { KB_TOOL_INSTALL_STAGE } from '@kitbag/core-native';
import { describe, expect, it, vi } from 'vitest';

import { tool } from './catalogue.test-helper.ts';
import { followDownloadedSwitches } from './downloadedSwitches.ts';
import { createToolInstallStore } from './installStore.ts';
import {
  fakeInstaller,
  fakeToolData,
  installUpdate,
} from './installStore.test-helper.ts';
import { createToolSwitchesStore } from './store.ts';

function stores() {
  const installed = new Set(['drone']);
  const version = (toolId: string) => (installed.has(toolId) ? '1.0.2' : null);
  const { native, send } = fakeInstaller(() => ({
    hostVersionName: '0.31.0',
    indexProblem: null,
    highWaterProblem: null,
    tools: ['drone', 'chords', 'tuner'].map((toolId) =>
      tool(toolId, version(toolId)),
    ),
  }));
  native.remove.mockImplementation((toolId) => {
    installed.delete(toolId);
    return Promise.resolve();
  });
  const install = createToolInstallStore({
    native,
    toolData: { forTool: fakeToolData().forTool },
  });
  const loadFor = vi.fn((ids: readonly string[]) => ids);
  const save = vi.fn();
  const tools = createToolSwitchesStore({ load: () => [], loadFor, save });
  const finishInstall = async (toolId: string) => {
    installed.add(toolId);
    send(installUpdate(toolId, KB_TOOL_INSTALL_STAGE.installed));
    await install.getState().refresh();
  };
  return { install, tools, loadFor, save, finishInstall };
}

describe('downloaded tool switches', () => {
  it('restores the stored switch of each tool on the phone once the catalogue arrives', async () => {
    const { install, tools, loadFor } = stores();
    followDownloadedSwitches(['tuner'], install, tools);
    expect(tools.getState().off).toEqual([]);
    await install.getState().refresh();
    expect(loadFor).toHaveBeenCalledWith(['drone']);
    expect(tools.getState().off).toEqual(['drone']);
  });

  it('stops following when asked', async () => {
    const { install, tools, loadFor } = stores();
    followDownloadedSwitches(['tuner'], install, tools)();
    await install.getState().refresh();
    expect(loadFor).not.toHaveBeenCalled();
  });

  it('switches a reinstalled tool back on although it was off when removed', async () => {
    const { install, tools, finishInstall } = stores();
    followDownloadedSwitches(['tuner'], install, tools);
    await install.getState().refresh();
    await install.getState().remove('drone');
    expect(tools.getState().off).toEqual(['drone']);
    await finishInstall('drone');
    expect(tools.getState().off).toEqual([]);
  });

  it('keeps an updated tool off when it was off before the update', async () => {
    const { install, tools, finishInstall } = stores();
    followDownloadedSwitches(['tuner'], install, tools);
    await install.getState().refresh();
    await finishInstall('drone');
    expect(tools.getState().off).toEqual(['drone']);
  });

  it('switches on a tool installed after a restart over the switch stored off', async () => {
    const { install, tools, save, finishInstall } = stores();
    followDownloadedSwitches(['tuner'], install, tools);
    await install.getState().refresh();
    await finishInstall('chords');
    expect(tools.getState().off).toEqual(['drone']);
    expect(save).toHaveBeenLastCalledWith(['drone']);
  });
});
