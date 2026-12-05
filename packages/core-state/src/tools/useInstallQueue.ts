import { useStore } from 'zustand';

import {
  getInstallQueueStore,
  type InstallQueueStore,
} from './installQueue.ts';

export function useInstallQueue<T>(
  selector: (state: InstallQueueStore) => T,
): T {
  return useStore(getInstallQueueStore(), selector);
}
