import type { ToolDataRepository } from '@kitbag/core-db';
import { TOOL_ID_PATTERN } from '@kitbag/core-plugin-api';
import {
  jsonToolData,
  scopedToolStoreFactory,
  type ScopedJson,
  type ScopedToolData,
  type ScopedToolStoreFactory,
  type ToolDataOperation,
} from '@kitbag/core-state';

import { getDatabase } from '../runtime/database';

export type ScopedToolHost<H> = Omit<H, 'data' | 'store'> & {
  readonly data: ScopedToolData;
  readonly store: ScopedToolStoreFactory;
};

const appToolData = (): ToolDataRepository => getDatabase().toolData;

function lazyToolData(
  toolId: string,
  openToolData: () => ToolDataRepository,
): ScopedToolData {
  const scoped = () => jsonToolData(openToolData().forTool(toolId));
  return {
    async get<T extends ScopedJson>(key: string): Promise<T | null> {
      return scoped().get<T>(key);
    },
    async set(key, value) {
      return scoped().set(key, value);
    },
    async remove(key) {
      return scoped().remove(key);
    },
  };
}

export function hostFor<H extends object>(
  toolId: string,
  shared: H,
  openToolData: () => ToolDataRepository = appToolData,
): ScopedToolHost<H> {
  if (!TOOL_ID_PATTERN.test(toolId))
    throw new Error(`[kitbag] invalid tool id "${toolId}"`);
  const data = lazyToolData(toolId, openToolData);
  const reportError = (error: unknown, operation: ToolDataOperation) => {
    console.warn(`[kitbag] ${toolId} data ${operation} failed`, error);
  };
  return { ...shared, data, store: scopedToolStoreFactory(data, reportError) };
}
