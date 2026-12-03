import { useCallback, useMemo } from 'react';

import { useIntonation } from '../context.ts';
import {
  addSession,
  bestRatioForTarget,
  type IntonationMode,
  type IntonationSessionRecord,
  type IntonationTarget,
} from '../logic.ts';

export function useTrainer(mode: IntonationMode) {
  const { host, store, useDrone } = useIntonation();
  const drone = useDrone();
  const ear = store((s) => s.ear);
  const history = store((s) => s.history);
  const target = useMemo<IntonationTarget>(
    () => ({ rootMidi: drone.rootMidi, intervalIndex: ear.intervalIndex }),
    [drone.rootMidi, ear.intervalIndex],
  );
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
  return { host, store, drone, ear, target, onRecord, bestRatio };
}

export function useAgain(closeSummary: () => void, start: () => void) {
  return useCallback(() => {
    closeSummary();
    start();
  }, [closeSummary, start]);
}
