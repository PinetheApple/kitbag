import { useStore } from 'zustand';

import { getToolBridgeStore, type ToolBridgeStore } from './bridge.ts';

export function useToolBridge<T>(selector: (state: ToolBridgeStore) => T): T {
  return useStore(getToolBridgeStore(), selector);
}
