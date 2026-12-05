import { useInstallQueue, useToolInstall } from '@kitbag/core-state';
import { useMemo } from 'react';

import { activeJob, type QueueView } from './subtext.ts';

export function useQueueView(): QueueView {
  const active = useInstallQueue((s) => s.active);
  const waiting = useInstallQueue((s) => s.waiting);
  const job = useToolInstall((s) => activeJob(s.jobs, active));
  return useMemo(() => ({ active, waiting, job }), [active, waiting, job]);
}
