import { KB_TOOL_INSTALL_STAGE } from '@kitbag/core-native';
import { describe, expect, it, vi } from 'vitest';
import { createStore } from 'zustand/vanilla';

import { catalogue, tool } from './catalogue.test-helper.ts';
import {
  createInstallQueueStore,
  type QueuedInstalls,
} from './installQueue.ts';
import { INSTALL_START, type ToolJob } from './installStore.ts';

const STAGE = KB_TOOL_INSTALL_STAGE;
const TOOLS = ['tuner', 'songs', 'stems'] as const;

function job(stage: ToolJob['stage']): ToolJob {
  return {
    stage,
    receivedBytes: 0,
    totalBytes: 0,
    failure: null,
    neededBytes: 0,
    freeBytes: 0,
  };
}

function flush() {
  return new Promise<void>((resolve) => {
    setTimeout(resolve, 0);
  });
}

function fakeInstalls() {
  const install = vi.fn<QueuedInstalls['install']>();
  const installs = createStore<QueuedInstalls>(() => ({
    jobs: {},
    install,
    catalogue: null,
  }));
  install.mockImplementation((toolId) => {
    installs.setState({
      jobs: { ...installs.getState().jobs, [toolId]: job(STAGE.downloading) },
    });
    return Promise.resolve(INSTALL_START.started);
  });
  const end = (toolId: string, stage: ToolJob['stage']) => {
    installs.setState({
      jobs: { ...installs.getState().jobs, [toolId]: job(stage) },
    });
  };
  const queue = createInstallQueueStore({ installs: () => installs });
  return { install, end, queue, installs };
}

describe('install queue', () => {
  it('installs one tool at a time, in list order', async () => {
    const { install, end, queue } = fakeInstalls();
    queue.getState().enqueue(TOOLS);
    await flush();
    expect(install.mock.calls.map(([id]) => id)).toEqual(['tuner']);
    expect(queue.getState().active).toBe('tuner');
    expect(queue.getState().waiting).toEqual(['songs', 'stems']);
    end('tuner', STAGE.installed);
    await flush();
    expect(install.mock.calls.map(([id]) => id)).toEqual(['tuner', 'songs']);
    expect(queue.getState().waiting).toEqual(['stems']);
  });

  it('goes on to the next tool when one fails', async () => {
    const { install, end, queue } = fakeInstalls();
    queue.getState().enqueue(TOOLS);
    await flush();
    end('tuner', STAGE.failed);
    await flush();
    expect(queue.getState().active).toBe('songs');
    end('songs', STAGE.installed);
    await flush();
    end('stems', STAGE.installed);
    await flush();
    expect(install.mock.calls.map(([id]) => id)).toEqual([...TOOLS]);
    expect(queue.getState().active).toBeNull();
  });

  it('goes on when an install does not start or throws', async () => {
    const { install, queue } = fakeInstalls();
    install
      .mockResolvedValueOnce(INSTALL_START.busy)
      .mockRejectedValueOnce(new Error('gone'));
    queue.getState().enqueue(TOOLS);
    await flush();
    expect(queue.getState().active).toBe('stems');
  });

  it('leaves the next tool waiting until the current one finishes', async () => {
    const { end, queue } = fakeInstalls();
    queue.getState().enqueue(TOOLS);
    await flush();
    end('tuner', STAGE.checking);
    await flush();
    expect(queue.getState().active).toBe('tuner');
  });

  it('adds a single tool behind the running one, once', async () => {
    const { end, queue, install } = fakeInstalls();
    queue.getState().enqueue(['tuner']);
    queue.getState().enqueue(['songs']);
    queue.getState().enqueue(['songs', 'tuner']);
    await flush();
    expect(queue.getState().waiting).toEqual(['songs']);
    end('tuner', STAGE.installed);
    await flush();
    expect(install.mock.calls.map(([id]) => id)).toEqual(['tuner', 'songs']);
  });

  it('skips a waiting tool that is already installed by its turn', async () => {
    const { install, end, queue, installs } = fakeInstalls();
    queue.getState().enqueue(TOOLS);
    await flush();
    installs.setState({ catalogue: catalogue([tool('songs', '1.0.0')]) });
    end('tuner', STAGE.installed);
    await flush();
    expect(install.mock.calls.map(([id]) => id)).toEqual(['tuner', 'stems']);
  });

  it('reports each tool that fails, is unavailable or throws', async () => {
    const { install, end, queue } = fakeInstalls();
    const onFailed = vi.fn<(toolId: string) => void>();
    install
      .mockResolvedValueOnce(INSTALL_START.unavailable)
      .mockResolvedValueOnce(INSTALL_START.requirementFailed)
      .mockRejectedValueOnce(new Error('gone'));
    queue.getState().enqueue([...TOOLS, 'drone', 'tempo'], onFailed);
    await flush();
    end('drone', STAGE.failed);
    await flush();
    end('tempo', STAGE.installed);
    await flush();
    expect(onFailed.mock.calls.map(([id]) => id)).toEqual([...TOOLS, 'drone']);
  });

  it('does not report a tool that installs or is busy', async () => {
    const { install, end, queue } = fakeInstalls();
    const onFailed = vi.fn<(toolId: string) => void>();
    install.mockResolvedValueOnce(INSTALL_START.busy);
    queue.getState().enqueue(['tuner', 'songs'], onFailed);
    await flush();
    end('songs', STAGE.installed);
    await flush();
    expect(onFailed).not.toHaveBeenCalled();
  });
});
