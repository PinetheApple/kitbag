import { configureToolsPersistence, getToolsStore } from '@kitbag/core-state';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { TOOL_ID } from '@/home/registry';

vi.mock('@/toolHost/toolHost', async () => {
  const { fakeHost } =
    await import('@kitbag/tool-drone/src/testing/fakeHost.test-helper.ts');
  return { toolHost: fakeHost().host };
});
vi.mock('@/listening/listening', () => ({ listening: {} }));
vi.mock('@kitbag/tool-metronome', () => ({
  countInLabel: vi.fn(),
  useCustomSoundViews: vi.fn(),
}));
vi.mock('@kitbag/tool-stems', () => ({ register: () => ({ id: 'stems' }) }));
vi.mock('@kitbag/tool-sync', () => ({ register: () => ({ id: 'sync' }) }));
vi.mock('@kitbag/tool-tuner', () => ({ register: () => ({ id: 'tuner' }) }));

const intonation = vi.hoisted(() => ({
  host: undefined as object | undefined,
}));
vi.mock('@kitbag/tool-intonation', () => ({
  register: (host: object) => {
    intonation.host = host;
    return { id: 'intonation' };
  },
}));

const earTrainer = vi.hoisted(() => ({
  host: undefined as object | undefined,
}));
vi.mock('@kitbag/tool-ear-trainer', () => ({
  register: (host: object) => {
    earTrainer.host = host;
    return { id: 'ear-trainer' };
  },
}));

const { compiledTools } = await import('./compiledTools.ts');

afterEach(() => {
  getToolsStore().getState().setOff([]);
});

describe('compiledTools', () => {
  it('leaves the Tools store for the tools runtime to configure', () => {
    expect(() => {
      configureToolsPersistence({
        load: () => [],
        loadFor: () => [],
        save: () => undefined,
      });
    }).not.toThrow();
  });

  it('registers the drone under the id Home and the route gate use', () => {
    expect(compiledTools.drone.id).toBe(TOOL_ID.drone);
  });

  it('publishes the registered drone on the shared host', () => {
    expect(compiledTools.host.drone).toBe(compiledTools.drone.drone);
  });

  it('withdraws it while the Drone is switched off', () => {
    getToolsStore().getState().setOff([TOOL_ID.drone]);
    expect(compiledTools.host.drone).toBeUndefined();
  });

  it('registers the Intonation trainer on the shared host', () => {
    expect(intonation.host).toBe(compiledTools.host);
    expect(compiledTools.intonation.id).toBe(TOOL_ID.intonation);
  });

  it('registers the Ear trainer on the shared host', () => {
    expect(earTrainer.host).toBe(compiledTools.host);
    expect(compiledTools.earTrainer.id).toBe(TOOL_ID.earTrainer);
  });
});
