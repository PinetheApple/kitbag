import { useMemo } from 'react';

import { useIntonation } from '../context.ts';
import type { IntonationTarget } from '../logic.ts';

export function useTrainerTarget() {
  const { host, store, useDrone } = useIntonation();
  const drone = useDrone();
  const ear = store((s) => s.ear);
  const target = useMemo<IntonationTarget>(
    () => ({ rootMidi: drone.rootMidi, intervalIndex: ear.intervalIndex }),
    [drone.rootMidi, ear.intervalIndex],
  );
  return { host, store, drone, ear, target };
}
