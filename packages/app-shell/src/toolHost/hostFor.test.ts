import { openTestDatabase } from '@kitbag/core-db/src/sqlite.test-helper';
import {
  createToolDataRepository,
  ToolDataRejected,
} from '@kitbag/core-db/src/tool-data-repository';
import { LEGACY_TOOL_IDS, TOOL_ID_PATTERN } from '@kitbag/core-plugin-api';
import { flushToolStores } from '@kitbag/core-state';
import { describe, expect, it, vi } from 'vitest';

import { TOOL_ID } from '../home/toolRoutes.ts';
import { hostFor } from './hostFor.ts';

const SHARED = { engine: { reads: {} }, store: { createToolStore: vi.fn() } };
const KEY = 'settings';
const DEFAULTS = { root: 'A', level: 0.5 };

const COMPILED_IDS: readonly string[] = Object.values(TOOL_ID);
const LEGACY_IDS: readonly string[] = LEGACY_TOOL_IDS;

function spyOpenToolData() {
  const repository = createToolDataRepository(openTestDatabase());
  return vi.fn(() => repository);
}

describe('hostFor', () => {
  it("keeps one tool from reading another tool's keys", async () => {
    const openToolData = spyOpenToolData();
    const drone = hostFor('drone', SHARED, openToolData);
    const chords = hostFor('chords', SHARED, openToolData);
    await drone.data.set(KEY, { root: 'D' });
    expect(await chords.data.get(KEY)).toBeNull();
    expect(await drone.data.get(KEY)).toEqual({ root: 'D' });
  });

  it('hydrates a persisted store from its own tool only, after a restart', async () => {
    const openToolData = spyOpenToolData();
    const persisted = (toolId: string) =>
      hostFor(toolId, SHARED, openToolData).store.createToolStore(DEFAULTS, {
        persist: { key: KEY },
      });
    const drone = persisted('drone');
    await drone.hydrated;
    drone.setState({ root: 'C' });
    await flushToolStores();
    const restarted = persisted('drone');
    const chords = persisted('chords');
    await Promise.all([restarted.hydrated, chords.hydrated]);
    expect(restarted.getState()).toEqual({ root: 'C', level: 0.5 });
    expect(chords.getState()).toEqual(DEFAULTS);
  });

  it('keeps the shared members and leaves a store without options in memory', () => {
    const openToolData = spyOpenToolData();
    const host = hostFor('drone', SHARED, openToolData);
    const store = host.store.createToolStore(DEFAULTS);
    expect(host.engine).toBe(SHARED.engine);
    expect(store.getState()).toEqual(DEFAULTS);
    expect('hydrated' in store).toBe(false);
    expect(openToolData).not.toHaveBeenCalled();
  });

  it('opens the database only when the tool first uses its data', async () => {
    const openToolData = spyOpenToolData();
    const host = hostFor('drone', SHARED, openToolData);
    expect(openToolData).not.toHaveBeenCalled();
    await host.data.get(KEY);
    expect(openToolData).toHaveBeenCalledTimes(1);
  });

  it.each(COMPILED_IDS)(
    'names the compiled-in tool %s with a valid id',
    (id) => {
      expect(TOOL_ID_PATTERN.test(id)).toBe(true);
    },
  );

  it.each(COMPILED_IDS.filter((id) => !LEGACY_IDS.includes(id)))(
    'gives the compiled-in tool %s its own data',
    async (toolId) => {
      const host = hostFor(toolId, SHARED, spyOpenToolData());
      await host.data.set(KEY, DEFAULTS);
      expect(await host.data.get(KEY)).toEqual(DEFAULTS);
    },
  );

  it.each(LEGACY_TOOL_IDS)(
    'gives the legacy tool %s a host whose data refuses writes',
    async (toolId) => {
      const host = hostFor(toolId, SHARED, spyOpenToolData());
      const write = host.data.set(KEY, DEFAULTS);
      await expect(write).rejects.toBeInstanceOf(ToolDataRejected);
      await expect(write).rejects.toMatchObject({ reason: 'legacyToolId' });
      expect(await host.data.get(KEY)).toBeNull();
    },
  );

  it.each([['Drone'], ['d'], ['../drone'], [''], ['earTrainer']])(
    'refuses the tool id %j before touching data',
    (toolId) => {
      const openToolData = spyOpenToolData();
      expect(() => hostFor(toolId, SHARED, openToolData)).toThrow(toolId);
      expect(openToolData).not.toHaveBeenCalled();
    },
  );

  it('names the operation when a read fails', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const failure = new Error('database closed');
    const host = hostFor('drone', SHARED, () => {
      throw failure;
    });
    await expect(host.data.get(KEY)).rejects.toBe(failure);
    const store = host.store.createToolStore(DEFAULTS, {
      persist: { key: KEY },
    });
    await store.hydrated;
    expect(warn).toHaveBeenCalledWith(
      expect.stringMatching(/drone.*read/),
      failure,
    );
    warn.mockRestore();
  });
});
