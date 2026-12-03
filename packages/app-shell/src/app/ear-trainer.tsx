import { useLastTool, useTools } from '@kitbag/core-state';
import type { DroneAbsence } from '@kitbag/tool-ear-trainer';
import { useCallback, useEffect } from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { compiledTools } from '@/compiledTools';
import { BUILT_TOOL_IDS, TOOL_ID } from '@/home/registry';
import { gated } from '@/home/ToolGate';
import { useToolOn } from '@/home/toolsOn';
import { useBackOrHome } from '@/runtime/backOrHome';
import { toolSwitchStep } from '@/settings/toolsText';

const EarTrainer = compiledTools.earTrainer.screens.trainer;
const DRONE_ABSENCE: DroneAbsence = BUILT_TOOL_IDS.includes(TOOL_ID.drone)
  ? 'switchedOff'
  : 'notInstalled';
const DRONE_KEY = { on: 'droneOn', off: 'droneOff' } as const;

function EarTrainerRoute() {
  const insets = useSafeAreaInsets();
  const markUsed = useLastTool((s) => s.markUsed);
  const goBack = useBackOrHome();
  const droneOn = useToolOn()(TOOL_ID.drone);
  const off = useTools((s) => s.off);
  const setOff = useTools((s) => s.setOff);
  const turnDroneOn = useCallback(() => {
    setOff(toolSwitchStep(off, TOOL_ID.drone, true).off);
  }, [off, setOff]);

  useEffect(() => {
    markUsed(TOOL_ID.earTrainer);
  }, [markUsed]);

  // The trainer resolves the host's Drone once, on mount.
  return (
    <EarTrainer
      key={droneOn ? DRONE_KEY.on : DRONE_KEY.off}
      insets={insets}
      onBack={goBack}
      droneAbsence={DRONE_ABSENCE}
      onDroneAction={turnDroneOn}
    />
  );
}

export default gated(TOOL_ID.earTrainer, EarTrainerRoute);
