import type {
  PersistedToolStore,
  PersistedToolStoreOptions,
  ToolData,
  ToolStore,
  ToolStoreFactory,
} from '@kitbag/core-plugin-api';

import { createToolStore } from './createToolStore.ts';
import {
  createPersistedToolStore,
  type ToolStorePersistence,
} from './persistedToolStore.ts';

export function scopedToolStoreFactory(
  data: ToolData,
  onError: ToolStorePersistence['onError'],
): ToolStoreFactory {
  const byKey = new Map<string, PersistedToolStore<object>>();
  function create<S extends object>(
    initial: S,
    options: PersistedToolStoreOptions,
  ): PersistedToolStore<S>;
  function create<S extends object>(initial: S): ToolStore<S>;
  function create<S extends object>(
    initial: S,
    options?: PersistedToolStoreOptions,
  ): ToolStore<S> {
    if (options === undefined) return createToolStore(initial);
    const { key } = options.persist;
    const memo = byKey.get(key);
    if (memo && key === '') return memo as PersistedToolStore<S>;
    const store = createPersistedToolStore(initial, { data, key, onError });
    byKey.set(key, store);
    return store;
  }
  return { createToolStore: create };
}
