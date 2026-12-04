import type {
  PersistedToolStore,
  PersistedToolStoreOptions,
  ToolData,
  ToolStore,
  ToolStoreFactory,
} from '@kitbag/core-plugin-api';

import type { ToolStorePersistence } from './persistedToolStore.ts';
import { scopedToolStoreFactory } from './scopedToolStoreFactory.ts';

export function recordingToolStoreFactory(
  data: ToolData,
  onError: ToolStorePersistence['onError'],
) {
  const real = scopedToolStoreFactory(data, onError);
  const made: ToolStore<object>[] = [];
  const persisted = new Map<string, PersistedToolStore<object>>();
  function create<S extends object>(
    initial: S,
    options: PersistedToolStoreOptions,
  ): PersistedToolStore<S>;
  function create<S extends object>(initial: S): ToolStore<S>;
  function create<S extends object>(
    initial: S,
    options?: PersistedToolStoreOptions,
  ): ToolStore<S> {
    if (options === undefined) {
      const store = real.createToolStore(initial);
      made.push(store);
      return store;
    }
    const store = real.createToolStore(initial, options);
    persisted.set(options.persist.key, store);
    return store;
  }
  const factory: ToolStoreFactory = { createToolStore: create };
  return { factory, made, persisted };
}
