import { useLastTool } from '@kitbag/core-state';
import type { DroneAbsence } from '@kitbag/tool-intonation';
import { useCallback, useEffect } from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { compiledTools } from '@/compiledTools';
import { BUILT_TOOL_IDS, TOOL_ID } from '@/home/registry';
import { gated } from '@/home/ToolGate';
import { useToolOn } from '@/home/toolsOn';
import { useBackOrHome } from '@/runtime/backOrHome';
import { useSettingsRoutes } from '@/settings/settingsRoutes';

const IntonationTrainer = compiledTools.intonation.screens.trainer;
const DRONE_ABSENCE: DroneAbsence = BUILT_TOOL_IDS.includes(TOOL_ID.drone)
  ? 'switchedOff'
  : 'notInstalled';
const DRONE_KEY = { on: 'droneOn', off: 'droneOff' } as const;

function IntonationRoute() {
  const insets = useSafeAreaInsets();
  const markUsed = useLastTool((s) => s.markUsed);
  const goBack = useBackOrHome();
  const droneOn = useToolOn()(TOOL_ID.drone);
  const { openToolPage } = useSettingsRoutes();
  const openDronePage = useCallback(() => {
    openToolPage(TOOL_ID.drone);
  }, [openToolPage]);

  useEffect(() => {
    markUsed(TOOL_ID.intonation);
  }, [markUsed]);

  // The trainer resolves the host's Drone once, on mount.
  return (
    <IntonationTrainer
      key={droneOn ? DRONE_KEY.on : DRONE_KEY.off}
      insets={insets}
      onBack={goBack}
      droneAbsence={DRONE_ABSENCE}
      onDroneAction={openDronePage}
    />
  );
}

export default gated(TOOL_ID.intonation, IntonationRoute);
