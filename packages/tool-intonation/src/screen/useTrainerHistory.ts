import { useCallback, useMemo } from 'react';

import { useIntonation } from '../context.ts';
import {
  addSession,
  bestRatioForTarget,
  type IntonationMode,
  type IntonationSessionRecord,
  type IntonationTarget,
} from '../logic.ts';

export function useTrainerHistory(
  mode: IntonationMode,
  target: IntonationTarget,
) {
  const { store } = useIntonation();
  const history = store((s) => s.history);
  const onRecord = useCallback(
    (record: IntonationSessionRecord) => {
      store.setState((s) => ({ history: addSession(s.history, record) }));
    },
    [store],
  );
  const bestRatio = useMemo(
    () => bestRatioForTarget(history, mode, target),
    [history, mode, target],
  );
  return { onRecord, bestRatio };
}
