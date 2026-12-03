import { useLastTool } from '@kitbag/core-state';
import { useEffect } from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { compiledTools } from '@/compiledTools';
import { TOOL_ID } from '@/home/registry';
import { gated } from '@/home/ToolGate';
import { useBackOrHome } from '@/runtime/backOrHome';
import { useTrainerDrone } from '@/runtime/useTrainerDrone';

const IntonationTrainer = compiledTools.intonation.screens.trainer;

function IntonationRoute() {
  const insets = useSafeAreaInsets();
  const markUsed = useLastTool((s) => s.markUsed);
  const goBack = useBackOrHome();
  const { key, droneAbsence, onDroneAction } = useTrainerDrone();

  useEffect(() => {
    markUsed(TOOL_ID.intonation);
  }, [markUsed]);

  return (
    <IntonationTrainer
      key={key}
      insets={insets}
      onBack={goBack}
      droneAbsence={droneAbsence}
      onDroneAction={onDroneAction}
    />
  );
}

export default gated(TOOL_ID.intonation, IntonationRoute);
