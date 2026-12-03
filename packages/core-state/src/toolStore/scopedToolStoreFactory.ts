import type {
  CreateToolStore,
  ToolData,
  ToolStore,
  ToolStoreFactory,
  ToolStoreOptions,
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
  const byKey = new Map<string, unknown>();
  const create = <S extends object>(
    initial: S,
    options?: ToolStoreOptions,
  ): ToolStore<S> => {
    const key = options?.persist?.key;
    if (key === undefined) return createToolStore(initial);
    if (byKey.has(key)) return byKey.get(key) as ToolStore<S>;
    const store = createPersistedToolStore(initial, { data, key, onError });
    byKey.set(key, store);
    return store;
  };
  return { createToolStore: create as CreateToolStore };
}
