import {
  KB_TOOL_DOWNLOADS,
  KB_TOOL_INSTALL_STAGE,
  KB_TOOL_REJECTION,
  type ToolCatalogue,
  type ToolInstallUpdate,
} from '@kitbag/core-native';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  BUILT,
  catalogue as listing,
  tool,
  UNLISTED,
} from './catalogue.test-helper.ts';
import { createToolInstallStore, INSTALL_START } from './installStore.ts';
import {
  fakeInstaller,
  fakeToolData,
  installUpdate,
} from './installStore.test-helper.ts';

const ID = 'recorder';
const DRONE = 'drone';
const CHORDS = 'chords';
const INSTALLED_VERSION = '1.0.0';
const STAGE = KB_TOOL_INSTALL_STAGE;

let index: ToolCatalogue;
let native: ReturnType<typeof fakeInstaller>['native'];
let send: ReturnType<typeof fakeInstaller>['send'];
let forTool: ReturnType<typeof fakeToolData>['forTool'];

function requiring(requires: readonly string[], ...installed: string[]) {
  const required = [DRONE, CHORDS].map((toolId) =>
    tool(toolId, installed.includes(toolId) ? INSTALLED_VERSION : null),
  );
  index = listing([{ ...tool(ID), requires }, ...required]);
}

function store() {
  return createToolInstallStore({
    native,
    toolData: { forTool },
    builtIds: BUILT,
  });
}

function end(
  toolId: string,
  stage: ToolInstallUpdate['stage'],
  fields: Partial<ToolInstallUpdate> = {},
) {
  send(installUpdate(toolId, stage, fields));
}

function startedLast(toolId: string) {
  return vi.waitFor(() => {
    expect(native.install).toHaveBeenLastCalledWith(toolId, false);
  });
}

beforeEach(() => {
  ({ native, send } = fakeInstaller(() => index));
  ({ forTool } = fakeToolData());
});

describe('install with requirements', () => {
  it('installs each missing requirement in order, and the tool only once they are installed', async () => {
    requiring([DRONE, CHORDS]);
    const tools = store();
    const started = tools.getState().install(ID);
    await startedLast(DRONE);
    expect(tools.getState().jobs[ID]?.stage).toBe(STAGE.downloading);
    end(DRONE, STAGE.installed);
    await startedLast(CHORDS);
    end(CHORDS, STAGE.installed);

    expect(await started).toBe(INSTALL_START.started);
    expect(native.install.mock.calls).toEqual([
      [DRONE, false],
      [CHORDS, false],
      [ID, false],
    ]);
  });

  it('installs the requirements of a requirement before it', async () => {
    index = listing([
      { ...tool(ID), requires: [CHORDS] },
      { ...tool(CHORDS), requires: [DRONE] },
      tool(DRONE),
    ]);
    const started = store().getState().install(ID);
    await startedLast(DRONE);
    end(DRONE, STAGE.installed);
    await startedLast(CHORDS);
    end(CHORDS, STAGE.installed);

    expect(await started).toBe(INSTALL_START.started);
    expect(native.install.mock.calls).toEqual([
      [DRONE, false],
      [CHORDS, false],
      [ID, false],
    ]);
  });

  it('skips a requirement that is built in or already installed', async () => {
    requiring([...BUILT, DRONE, CHORDS], DRONE, CHORDS);
    expect(await store().getState().install(ID)).toBe(INSTALL_START.started);
    expect(native.install).toHaveBeenCalledExactlyOnceWith(ID, false);
  });

  it('stops at a requirement that fails, and shows its failure on the tool', async () => {
    requiring([DRONE, CHORDS]);
    const tools = store();
    const started = tools.getState().install(ID);
    await startedLast(DRONE);
    end(DRONE, STAGE.failed, { failure: KB_TOOL_REJECTION.offline });

    expect(await started).toBe(INSTALL_START.requirementFailed);
    expect(native.install).toHaveBeenCalledExactlyOnceWith(DRONE, false);
    expect(tools.getState().jobs[ID]).toMatchObject({
      stage: STAGE.failed,
      failure: KB_TOOL_REJECTION.offline,
    });
  });

  it('stops when a requirement is cancelled, and the tool goes back to idle', async () => {
    requiring([DRONE]);
    const tools = store();
    const started = tools.getState().install(ID);
    await startedLast(DRONE);
    end(DRONE, STAGE.cancelled, { failure: KB_TOOL_REJECTION.cancelled });

    expect(await started).toBe(INSTALL_START.cancelled);
    expect(native.install).toHaveBeenCalledExactlyOnceWith(DRONE, false);
    expect(tools.getState().jobs[ID]).toBeUndefined();
  });

  it('refuses, starting nothing, while a requirement is not in the index', async () => {
    requiring([DRONE, UNLISTED]);
    const tools = store();
    expect(await tools.getState().install(ID)).toBe(INSTALL_START.unavailable);
    expect(native.install).not.toHaveBeenCalled();
    expect(tools.getState().jobs).toEqual({});
  });

  it.each([
    ['was never read', false],
    ['was read before', true],
  ])(
    'refuses, starting nothing, when the catalogue cannot be read and %s',
    async (_, readBefore) => {
      requiring([]);
      const tools = store();
      if (readBefore) await tools.getState().refresh();
      native.catalogue.mockRejectedValue(new Error(KB_TOOL_REJECTION.index));
      expect(await tools.getState().install(ID)).toBe(
        INSTALL_START.unavailable,
      );
      expect(native.install).not.toHaveBeenCalled();
    },
  );

  it('asks for the opt-in before looking at requirements', async () => {
    requiring([UNLISTED]);
    native.downloads.mockResolvedValue(KB_TOOL_DOWNLOADS.unasked);
    expect(await store().getState().install(ID)).toBe(INSTALL_START.optIn);
    expect(native.catalogue).not.toHaveBeenCalled();
  });
});

describe('a requirement native will not start', () => {
  it('gives up as busy when nothing is installing it and it is not installed', async () => {
    requiring([DRONE]);
    native.install.mockResolvedValueOnce(false);
    const tools = store();
    expect(await tools.getState().install(ID)).toBe(INSTALL_START.busy);
    expect(native.install).toHaveBeenCalledExactlyOnceWith(DRONE, false);
    expect(tools.getState().jobs).toEqual({});
  });

  it('counts as done when the catalogue now shows it installed', async () => {
    requiring([DRONE]);
    native.install.mockImplementationOnce(() => {
      requiring([DRONE], DRONE);
      return Promise.resolve(false);
    });
    expect(await store().getState().install(ID)).toBe(INSTALL_START.started);
    expect(native.install.mock.calls).toEqual([
      [DRONE, false],
      [ID, false],
    ]);
  });
});

describe('cancel with requirements', () => {
  it('cancels the running requirement and stops at once when the tool is cancelled', async () => {
    requiring([DRONE, CHORDS]);
    const tools = store();
    const started = tools.getState().install(ID);
    await startedLast(DRONE);
    tools.getState().cancel(ID);

    expect(native.cancel).toHaveBeenCalledExactlyOnceWith(DRONE);
    expect(await started).toBe(INSTALL_START.cancelled);
    expect(native.install).toHaveBeenCalledExactlyOnceWith(DRONE, false);
    expect(tools.getState().jobs[ID]).toBeUndefined();
  });

  it('cancels the tool itself when cancelled while the tool is starting', async () => {
    requiring([DRONE]);
    const tools = store();
    const started = tools.getState().install(ID);
    await startedLast(DRONE);
    let accept: (accepted: boolean) => void = () => undefined;
    native.install.mockReturnValueOnce(
      new Promise<boolean>((resolve) => {
        accept = resolve;
      }),
    );
    end(DRONE, STAGE.installed);
    await startedLast(ID);
    tools.getState().cancel(ID);
    accept(true);

    expect(await started).toBe(INSTALL_START.started);
    expect(native.cancel).toHaveBeenCalledExactlyOnceWith(ID);
  });

  it('stops waiting on a requirement another install started, without cancelling it', async () => {
    index = listing([
      { ...tool(ID), requires: [DRONE] },
      { ...tool(CHORDS), requires: [DRONE] },
      tool(DRONE),
    ]);
    const tools = store();
    const first = tools.getState().install(ID);
    await startedLast(DRONE);
    native.install.mockResolvedValueOnce(false);
    const second = tools.getState().install(CHORDS);
    await vi.waitFor(() => {
      expect(native.install).toHaveBeenCalledTimes(2);
    });
    tools.getState().cancel(CHORDS);

    expect(native.cancel).not.toHaveBeenCalled();
    expect(await second).toBe(INSTALL_START.cancelled);
    end(DRONE, STAGE.installed);
    expect(await first).toBe(INSTALL_START.started);
  });
});
