import { useStore } from 'zustand';

import { getToolBreakerStore, type ToolBreakerStore } from './store.ts';

export function useToolBreaker<T>(selector: (state: ToolBreakerStore) => T): T {
  return useStore(getToolBreakerStore(), selector);
}
