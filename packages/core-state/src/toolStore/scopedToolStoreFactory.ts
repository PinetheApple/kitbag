import type { ToolStore } from '@kitbag/core-plugin-api';

import { createToolStore } from './createToolStore.ts';
import {
  createPersistedToolStore,
  type PersistedToolStore,
  type ScopedToolData,
  type ToolStorePersistence,
} from './persistedToolStore.ts';

export interface PersistedToolStoreOptions {
  readonly persist: { readonly key: string };
}

export type ToolStoreOptions = Partial<PersistedToolStoreOptions>;

export interface ScopedToolStoreFactory {
  createToolStore<S extends object>(
    initial: S,
    options: PersistedToolStoreOptions,
  ): PersistedToolStore<S>;
  createToolStore<S extends object>(
    initial: S,
    options?: ToolStoreOptions,
  ): ToolStore<S>;
}

export function scopedToolStoreFactory(
  data: ScopedToolData,
  onError: ToolStorePersistence['onError'],
): ScopedToolStoreFactory {
  const byKey = new Map<string, unknown>();
  const create = <S extends object>(
    initial: S,
    options?: ToolStoreOptions,
  ): ToolStore<S> => {
    const key = options?.persist?.key;
    if (key === undefined) return createToolStore(initial);
    if (byKey.has(`${key}-`)) return byKey.get(key) as PersistedToolStore<S>;
    const store = createPersistedToolStore(initial, { data, key, onError });
    byKey.set(key, store);
    return store;
  };
  return {
    createToolStore: create as ScopedToolStoreFactory['createToolStore'],
  };
}
