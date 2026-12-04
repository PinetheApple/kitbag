import { configureToolsPersistence, getToolsStore } from '@kitbag/core-state';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { TOOL_ID } from '@/home/registry';

const KEY = 'settings';
const SAVED = 'saved';

vi.mock('@/runtime/database', async (importOriginal) => {
  const { openTestDatabase } =
    await import('@kitbag/core-db/src/sqlite.test-helper');
  const { createToolDataRepository } =
    await import('@kitbag/core-db/src/tool-data-repository');
  const toolData = createToolDataRepository(openTestDatabase());
  return {
    ...(await importOriginal<object>()),
    getDatabase: () => ({ toolData }),
  };
});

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
const { getDatabase } = await import('@/runtime/database');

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

  it('publishes the registered drone on every tool host', () => {
    expect(compiledTools.hostOf(TOOL_ID.intonation).drone).toBe(
      compiledTools.drone.drone,
    );
    expect(compiledTools.hostOf(TOOL_ID.earTrainer).drone).toBe(
      compiledTools.drone.drone,
    );
  });

  it('withdraws it while the Drone is switched off', () => {
    getToolsStore().getState().setOff([TOOL_ID.drone]);
    expect(compiledTools.hostOf(TOOL_ID.intonation).drone).toBeUndefined();
  });

  it('registers the Intonation trainer on its own host, built once', () => {
    expect(intonation.host).toBe(compiledTools.hostOf(TOOL_ID.intonation));
    expect(intonation.host).not.toBe(earTrainer.host);
    expect(compiledTools.intonation.id).toBe(TOOL_ID.intonation);
  });

  it('registers the Ear trainer on its own host, built once', () => {
    expect(earTrainer.host).toBe(compiledTools.hostOf(TOOL_ID.earTrainer));
    expect(compiledTools.earTrainer.id).toBe(TOOL_ID.earTrainer);
  });

  it("scopes each tool's data to its own id", async () => {
    await compiledTools.hostOf(TOOL_ID.intonation).data.set(KEY, SAVED);
    expect(
      await compiledTools.hostOf(TOOL_ID.earTrainer).data.get(KEY),
    ).toBeNull();
    const stored = getDatabase().toolData.forTool(TOOL_ID.intonation);
    expect(await stored.get(KEY)).toBe(JSON.stringify(SAVED));
  });
});
