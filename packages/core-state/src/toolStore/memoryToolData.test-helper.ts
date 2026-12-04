import type { Json, ToolData } from '@kitbag/core-plugin-api';

import { parseStoredJson } from './jsonToolData.ts';

export function memoryToolData(rows = new Map<string, string>()) {
  const data: ToolData = {
    get: <T extends Json>(key: string): Promise<T | null> => {
      const text = rows.get(key);
      return Promise.resolve(
        text === undefined ? null : (parseStoredJson(text) as T | null),
      );
    },
    set: (key, value) => {
      rows.set(key, JSON.stringify(value));
      return Promise.resolve();
    },
    remove: (key) => {
      rows.delete(key);
      return Promise.resolve();
    },
  };
  return { data, rows };
}
