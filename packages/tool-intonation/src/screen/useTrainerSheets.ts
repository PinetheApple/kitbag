import { useCallback, useState } from 'react';

import type { IntonationMode } from '../logic.ts';

export type OpenSheet = 'none' | 'mode' | 'exercise' | 'drone';

export interface TrainerSheets {
  readonly sheet: OpenSheet;
  readonly closeSheet: () => void;
  readonly openMode: () => void;
  readonly openDrone: () => void;
  readonly openExercise: () => void;
  readonly selectMode: (mode: IntonationMode) => void;
}

export function useTrainerSheets(
  mode: IntonationMode,
  onSelectMode: ((mode: IntonationMode) => void) | undefined,
  canOpenExercise: boolean,
): TrainerSheets {
  const [sheet, setSheet] = useState<OpenSheet>('none');
  const closeSheet = useCallback(() => {
    setSheet('none');
  }, []);
  const openMode = useCallback(() => {
    setSheet('mode');
  }, []);
  const openDrone = useCallback(() => {
    setSheet('drone');
  }, []);
  const openExercise = useCallback(() => {
    if (canOpenExercise) setSheet('exercise');
  }, [canOpenExercise]);
  const selectMode = useCallback(
    (next: IntonationMode) => {
      setSheet('none');
      if (next !== mode) onSelectMode?.(next);
    },
    [mode, onSelectMode],
  );
  return { sheet, closeSheet, openMode, openDrone, openExercise, selectMode };
}
