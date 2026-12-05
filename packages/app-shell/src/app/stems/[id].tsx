import { useIsFocused, useLocalSearchParams, useNavigation } from 'expo-router';
import { useCallback } from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { compiledTools } from '@/compiledTools';
import { TOOL_ID } from '@/home/registry';
import { gated } from '@/home/ToolGate';
import { useViewedPlayerDock } from '@/miniPlayer/useViewedPlayerDock';
import {
  followParams,
  useLibraryRoutes,
  VIEW_SONG,
  type FollowParams,
} from '@/runtime/libraryRoutes';
import { useOpenPlayerTool } from '@/settings/useOpenPlayerTool';

const StemPlayerScreen = compiledTools.stems.screens.player;

interface StemRouteNavigation {
  readonly setParams: (params: FollowParams) => void;
}

function StemPlayerRoute() {
  const insets = useSafeAreaInsets();
  const routes = useLibraryRoutes();
  const navigation = useNavigation<StemRouteNavigation>();
  const focused = useIsFocused();
  const params = useLocalSearchParams<{
    id: string;
    [VIEW_SONG]?: string;
  }>();
  const dock = useViewedPlayerDock();
  const openPlayerTool = useOpenPlayerTool();
  const follow = useCallback(
    (stemSetId: number) => {
      navigation.setParams(followParams(stemSetId));
    },
    [navigation],
  );
  return (
    <StemPlayerScreen
      setId={Number(params.id)}
      view={params[VIEW_SONG] !== undefined}
      focused={focused}
      insets={insets}
      onBack={routes.back}
      onOpenStemSet={follow}
      onOpenSong={routes.replaceSong}
      onOpenMetronome={routes.toMetronome}
      onOpenSetlist={routes.openSetlist}
      onOpenPlayerTool={openPlayerTool}
      {...dock}
    />
  );
}

export default gated(TOOL_ID.stems, StemPlayerRoute);
