import type { ToolData as StoredToolData } from '@kitbag/core-db';
import type { Json, ToolData } from '@kitbag/core-plugin-api';

export function parseStoredJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

export function jsonToolData(data: StoredToolData): ToolData {
  return {
    get: async <T extends Json>(key: string): Promise<T | null> => {
      const text = await data.get(key);
      return text === null ? null : (parseStoredJson(text) as T | null);
    },
    set: (key, value) => data.set(key, JSON.stringify(value)),
    remove: (key) => data.remove(key),
  };
}
