import type { PersistedToolStore } from '@kitbag/core-plugin-api';

import type { IntonationHost } from './drone.ts';
import {
  addSession,
  HISTORY_KEY,
  NO_HISTORY,
  validHistory,
  type IntonationSessionRecord,
  type SavedHistory,
} from './logic.ts';

// The host skips loading a field changed before its read lands, so recording
// early would replace the saved history with this one session.
export function sessionRecorder(
  store: PersistedToolStore<SavedHistory>,
): (record: IntonationSessionRecord) => void {
  let loaded = false;
  const add = (record: IntonationSessionRecord) => {
    store.setState((s) => ({ history: addSession(s.history, record) }));
  };
  const markLoaded = () => {
    loaded = true;
  };
  store.hydrated.then(markLoaded, markLoaded);
  return (record) => {
    if (loaded) add(record);
    else
      void store.hydrated.catch(markLoaded).then(() => {
        add(record);
      });
  };
}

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
