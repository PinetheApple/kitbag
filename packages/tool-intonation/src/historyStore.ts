import type { PersistedToolStore } from '@kitbag/core-plugin-api';

import type { IntonationHost } from './drone.ts';
import {
  HISTORY_KEY,
  NO_HISTORY,
  validHistory,
  type SavedHistory,
} from './logic.ts';

export function createHistoryStore(
  host: IntonationHost,
): PersistedToolStore<SavedHistory> {
  const store = host.store.createToolStore(NO_HISTORY, {
    persist: { key: HISTORY_KEY },
  });
  const { intervalCount, noteBounds } = host.tone.constants;
  store.subscribe(({ history }) => {
    const valid = validHistory(history, { intervalCount, noteBounds });
    if (valid !== history) store.setState({ history: valid });
  });
  return store;
}
