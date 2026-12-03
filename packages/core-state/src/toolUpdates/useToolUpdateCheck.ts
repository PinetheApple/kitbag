import { useStore } from 'zustand';

import { getToolUpdateCheckStore, type ToolUpdateCheckStore } from './store.ts';

export function useToolUpdateCheck<T>(
  selector: (state: ToolUpdateCheckStore) => T,
): T {
  return useStore(getToolUpdateCheckStore(), selector);
}
