import type { OpenPlayerTool } from '@kitbag/core-plugin-api';
import {
  isPresetEntry,
  useLibrary,
  type PlayerKind,
  type QueuedSong,
  type SongStep,
} from '@kitbag/core-state';
import { useCallback } from 'react';

import { useOpenStemPlayer } from './useOpenStemPlayer.ts';

export interface StemStepHandlers {
  readonly onOpenStemSet?: ((stemSetId: number) => void) | undefined;
  readonly onSkipped?:
    ((passedAbsent: readonly QueuedSong[]) => void) | undefined;
  readonly onOpenPlayerTool?: OpenPlayerTool<PlayerKind> | undefined;
}

export function useStepSong({ onOpenStemSet, onSkipped }: StemStepHandlers) {
  const stepSong = useLibrary((s) => s.stepSong);
  const carrySkip = useLibrary((s) => s.carrySkip);
  const openStemPlayer = useOpenStemPlayer(onOpenStemSet);
  return useCallback(
    async (step: SongStep) => {
      const { entry, skipped, passedAbsent } = await stepSong(step);
      if (entry === undefined || isPresetEntry(entry)) {
        if (skipped || passedAbsent.length > 0) onSkipped?.(passedAbsent);
        return;
      }
      if (skipped) carrySkip(true);
      openStemPlayer(entry.stemSetId);
    },
    [stepSong, carrySkip, openStemPlayer, onSkipped],
  );
}
