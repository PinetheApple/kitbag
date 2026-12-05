import type { OpenPlayerTool } from '@kitbag/core-plugin-api';
import type { PlayerKind } from '@kitbag/core-state';
import { useCallback } from 'react';

import { toolIdOfPlayer } from '@/home/playerTools';

import { useSettingsRoutes } from './settingsRoutes.ts';

export function useOpenPlayerTool(): OpenPlayerTool<PlayerKind> {
  const { openToolPage } = useSettingsRoutes();
  return useCallback(
    (kind: PlayerKind) => {
      openToolPage(toolIdOfPlayer(kind));
    },
    [openToolPage],
  );
}
