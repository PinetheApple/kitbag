import { useStore } from 'zustand';

import { getToolSubtextStore, type ToolSubtextStore } from './subtextStore.ts';

export function useToolSubtextCache<T>(
  selector: (state: ToolSubtextStore) => T,
): T {
  return useStore(getToolSubtextStore(), selector);
}
