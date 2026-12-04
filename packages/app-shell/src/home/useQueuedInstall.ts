import { useInstallQueue, useToolInstall } from '@kitbag/core-state';
import { useMemo } from 'react';

import type { QueuedInstall } from './subtext.ts';

export function useQueuedInstall(): QueuedInstall {
  const active = useInstallQueue((s) => s.active);
  const waiting = useInstallQueue((s) => s.waiting);
  const job = useToolInstall((s) =>
    active === null ? undefined : s.jobs[active],
  );
  return useMemo(() => ({ active, waiting, job }), [active, waiting, job]);
}
