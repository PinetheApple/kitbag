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
  type FlushableToolStore,
  type ToolStorePersistence,
} from './persistedToolStore.ts';

export interface ScopedToolStoreFactory extends ToolStoreFactory {
  readonly hydrated: () => Promise<boolean>;
}

export function scopedToolStoreFactory(
  data: ToolData,
  onError: ToolStorePersistence['onError'],
): ScopedToolStoreFactory {
  const byKey = new Map<string, FlushableToolStore<object>>();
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
    if (memo) return memo as unknown as PersistedToolStore<S>;
    const store = createPersistedToolStore(initial, { data, key, onError });
    byKey.set(key, store);
    return store;
  }
  const hydrated = async () => {
    const stores = [...byKey.values()];
    await Promise.all(stores.map((store) => store.hydrated));
    return stores.every((store) => !store.readFailed());
  };
  return { createToolStore: create, hydrated };
}
