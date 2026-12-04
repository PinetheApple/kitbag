import type { ToolHost } from '@kitbag/core-plugin-api';
import { createScopedToolStore } from '@kitbag/core-state';
import { vi } from 'vitest';

export function drillHost(): ToolHost {
  return {
    store: { createToolStore: vi.fn(createScopedToolStore) },
  } as unknown as ToolHost;
}
