import { useLastTool } from '@kitbag/core-state';
import { useEffect } from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { compiledTools } from '@/compiledTools';
import { TOOL_ID } from '@/home/registry';
import { gated } from '@/home/ToolGate';
import { useBackOrHome } from '@/runtime/backOrHome';
import { useTrainerDrone } from '@/runtime/useTrainerDrone';

const EarTrainer = compiledTools.earTrainer.screens.trainer;

function EarTrainerRoute() {
  const insets = useSafeAreaInsets();
  const markUsed = useLastTool((s) => s.markUsed);
  const goBack = useBackOrHome();
  const { key, droneAbsence, onDroneAction } = useTrainerDrone();

  useEffect(() => {
    markUsed(TOOL_ID.earTrainer);
  }, [markUsed]);

  return (
    <EarTrainer
      key={key}
      insets={insets}
      onBack={goBack}
      droneAbsence={droneAbsence}
      onDroneAction={onDroneAction}
    />
  );
}

export default gated(TOOL_ID.earTrainer, EarTrainerRoute);
