import { useMemo } from 'react';

import { useIntonation } from '../context.ts';
import {
  bestRatioForTarget,
  type IntonationMode,
  type IntonationTarget,
} from '../logic.ts';

export function useTrainerHistory(
  mode: IntonationMode,
  target: IntonationTarget,
) {
  const { history: historyStore, recordSession } = useIntonation();
  const history = historyStore((s) => s.history);
  const bestRatio = useMemo(
    () => bestRatioForTarget(history, mode, target),
    [history, mode, target],
  );
  return { onRecord: recordSession, bestRatio };
}
