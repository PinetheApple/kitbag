import { useLastTool, type PlayerKind } from '@kitbag/core-state';
import { MetronomeScreen } from '@kitbag/tool-metronome';
import { useRouter } from 'expo-router';
import { useCallback, useEffect } from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { toolIdOfPlayer } from '@/home/playerTools';
import { TOOL_ID } from '@/home/registry';
import { gated } from '@/home/ToolGate';
import { TOOL_ROUTES } from '@/home/toolRoutes';
import { useBackOrHome } from '@/runtime/backOrHome';
import { useLibraryRoutes } from '@/runtime/libraryRoutes';
import { useSettingsRoutes } from '@/settings/settingsRoutes';

// The shell, not the tool, records the visit for Home's Continue card.
function MetronomeRoute() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const markUsed = useLastTool((s) => s.markUsed);

  useEffect(() => {
    markUsed(TOOL_ID.metronome);
  }, [markUsed]);

  const openSetlists = useCallback(() => {
    router.push(TOOL_ROUTES.metronome.setlists);
  }, [router]);

  const goBack = useBackOrHome();
  const routes = useLibraryRoutes();
  const { openToolPage } = useSettingsRoutes();
  const openPlayerTool = useCallback(
    (kind: PlayerKind) => {
      openToolPage(toolIdOfPlayer(kind));
    },
    [openToolPage],
  );

  return (
    <MetronomeScreen
      insets={insets}
      onBack={goBack}
      onOpenSetlists={openSetlists}
      onOpenStemSet={routes.openStemSet}
      onOpenPlayerTool={openPlayerTool}
    />
  );
}

export default gated(TOOL_ID.metronome, MetronomeRoute);
