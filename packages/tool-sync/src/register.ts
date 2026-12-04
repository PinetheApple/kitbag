import type {
  HomeSubtextContribution,
  MiniPlayerContribution,
  ToolHost,
  ToolPlugin,
} from '@kitbag/core-plugin-api';
import type { SessionChooser } from '@kitbag/core-state';

import { chooseSession } from './logic/chooseSession.ts';
import { homeSubtext } from './logic/miniPlayer.ts';
import { manifest } from './manifest.ts';
import {
  PlayAlongMiniPlayer,
  useLockedSubtext,
  usePlayAlongMiniShown,
} from './screen/PlayAlongMiniPlayer.tsx';
import { PlayAlongScreen } from './screen/PlayAlongScreen.tsx';

export interface MediaSessionContribution {
  readonly choose: SessionChooser;
}

export interface SyncPlugin extends ToolPlugin {
  readonly miniPlayer: MiniPlayerContribution;
  readonly useHomeSubtext: HomeSubtextContribution;
  readonly mediaSession: MediaSessionContribution;
}

function usePlayAlongSubtext(): string {
  return homeSubtext(useLockedSubtext());
}

export const register: (host: ToolHost<unknown>) => SyncPlugin = () => {
  const { id, name, icon } = manifest;
  return {
    id,
    name,
    icon,
    routes: [{ path: manifest.routes.home, screen: PlayAlongScreen }],
    miniPlayer: {
      Player: PlayAlongMiniPlayer,
      useShown: usePlayAlongMiniShown,
    },
    useHomeSubtext: usePlayAlongSubtext,
    mediaSession: { choose: chooseSession },
  };
};
