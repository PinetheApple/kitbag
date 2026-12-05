import { configureToolsPersistence, getToolsStore } from '@kitbag/core-state';
import { manifest as earTrainerManifest } from '@kitbag/tool-ear-trainer/manifest';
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
const registeredOn = vi.hoisted(() => {
  const hosts = new Map<string, object>();
  const register = (id: string) => (host: object) => {
    hosts.set(id, host);
    return { id };
  };
  return { hosts, register };
});
vi.mock('@kitbag/tool-practice-history', () => ({
  register: registeredOn.register('practiceHistory'),
}));
vi.mock('@kitbag/tool-stems', () => ({
  register: registeredOn.register('stems'),
}));
vi.mock('@kitbag/tool-sync', () => ({
  register: registeredOn.register('sync'),
}));
vi.mock('@kitbag/tool-tuner', () => ({
  register: registeredOn.register('tuner'),
}));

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
    expect(compiledTools.hostOf(earTrainerManifest.id).drone).toBe(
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
    expect(earTrainer.host).toBe(compiledTools.hostOf(earTrainerManifest.id));
    expect(compiledTools.earTrainer?.id).toBe(earTrainerManifest.id);
  });

  it.each([
    TOOL_ID.practiceHistory,
    TOOL_ID.stems,
    TOOL_ID.sync,
    TOOL_ID.tuner,
  ])('registers %s on its own host', (id) => {
    expect(registeredOn.hosts.get(id)).toBe(compiledTools.hostOf(id));
  });

  it('lists every compiled-in tool once, by id', () => {
    expect(compiledTools.registered.map((tool) => tool.id)).toEqual([
      TOOL_ID.drone,
      earTrainerManifest.id,
      TOOL_ID.intonation,
      TOOL_ID.practiceHistory,
      TOOL_ID.stems,
      TOOL_ID.sync,
      TOOL_ID.tuner,
    ]);
  });

  it("scopes each tool's data to its own id", async () => {
    await compiledTools.hostOf(TOOL_ID.intonation).data.set(KEY, SAVED);
    expect(
      await compiledTools.hostOf(earTrainerManifest.id).data.get(KEY),
    ).toBeNull();
    const stored = getDatabase().toolData.forTool(TOOL_ID.intonation);
    expect(await stored.get(KEY)).toBe(JSON.stringify(SAVED));
  });
});
