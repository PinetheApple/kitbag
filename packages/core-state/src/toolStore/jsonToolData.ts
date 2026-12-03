import type { ToolData } from '@kitbag/core-db';

import type { ScopedJson, ScopedToolData } from './persistedToolStore.ts';

export function parseStoredJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

export function jsonToolData(data: ToolData): ScopedToolData {
  return {
    get: async <T extends ScopedJson>(key: string): Promise<T | null> => {
      const text = await data.get(key);
      return text === null ? null : (parseStoredJson(text) as T | null);
    },
    set: (key, value) => data.set(key, JSON.stringify(value)),
    remove: (key) => data.remove(key),
  };
}
