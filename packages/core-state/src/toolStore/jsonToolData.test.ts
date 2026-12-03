import { openTestDatabase } from '@kitbag/core-db/src/sqlite.test-helper';
import {
  createToolDataRepository,
  MAX_TOOL_DATA_VALUE_BYTES,
} from '@kitbag/core-db/src/tool-data-repository';
import { describe, expect, it, vi } from 'vitest';

import { jsonToolData } from './jsonToolData.ts';
import { createPersistedToolStore } from './persistedToolStore.ts';
import { createToolStoreRegistry } from './toolStoreRegistry.ts';

const TOOL = 'drone';
const KEY = 'settings';

function openRepository() {
  const handle = openTestDatabase();
  return { handle, repository: createToolDataRepository(handle) };
}

function openStore<S extends object>(defaults: S, onError = vi.fn()) {
  const { repository } = openRepository();
  const store = createPersistedToolStore(defaults, {
    data: jsonToolData(repository.forTool(TOOL)),
    key: KEY,
    onError,
    registry: createToolStoreRegistry(),
  });
  return { repository, store };
}

describe('jsonToolData over the tool data repository', () => {
  it('reads back what it wrote, and null for a missing key', async () => {
    const data = jsonToolData(openRepository().repository.forTool(TOOL));
    await data.set(KEY, { root: 'D', voicing: ['root', 'fifth'] });
    expect(await data.get(KEY)).toEqual({
      root: 'D',
      voicing: ['root', 'fifth'],
    });
    await data.remove(KEY);
    expect(await data.get(KEY)).toBeNull();
  });

  it('reads a row that is not JSON as missing', async () => {
    const { handle, repository } = openRepository();
    handle.connection
      .prepare(
        'INSERT INTO tool_data (tool_id, key, value, updated_at) VALUES (?, ?, ?, 0)',
      )
      .run(TOOL, KEY, '{not json');
    expect(await jsonToolData(repository.forTool(TOOL)).get(KEY)).toBeNull();
  });
});

describe('the persisted store over the real repository', () => {
  it('survives a restart: a new store over the same database hydrates', async () => {
    const { repository } = openRepository();
    const defaults = { root: 'A', level: 0.5 };
    const deps = () => ({
      data: jsonToolData(repository.forTool(TOOL)),
      key: KEY,
      onError: vi.fn(),
    });
    const first = createPersistedToolStore(defaults, deps());
    await first.hydrated;
    first.setState({ root: 'F' });
    await first.flush();
    const restarted = createPersistedToolStore(defaults, deps());
    await restarted.hydrated;
    expect(restarted.getState()).toEqual({ root: 'F', level: 0.5 });
  });

  it('rejects a save over the size cap and keeps the last good value', async () => {
    const { repository, store } = openStore({ note: '' });
    await store.hydrated;
    store.setState({ note: 'kept' });
    await store.flush();
    store.setState({ note: 'x'.repeat(MAX_TOOL_DATA_VALUE_BYTES) });
    await expect(store.flush()).rejects.toMatchObject({ reason: 'tooLarge' });
    expect(store.getState().note).toHaveLength(MAX_TOOL_DATA_VALUE_BYTES);
    expect(await repository.forTool(TOOL).get(KEY)).toBe('{"note":"kept"}');
    store.setState({ note: 'again' });
    await store.flush();
    expect(await repository.forTool(TOOL).get(KEY)).toBe('{"note":"again"}');
  });

  it('reports a debounced save over the size cap as too large', async () => {
    const onError = vi.fn();
    const { store } = openStore({ note: '' }, onError);
    await store.hydrated;
    store.setState({ note: 'x'.repeat(MAX_TOOL_DATA_VALUE_BYTES) });
    await vi.waitFor(() => {
      expect(onError).toHaveBeenCalledWith(
        expect.objectContaining({ reason: 'tooLarge' }),
        'save',
      );
    });
  });
});
