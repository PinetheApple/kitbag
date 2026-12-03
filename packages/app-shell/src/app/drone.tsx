import { useLastTool } from '@kitbag/core-state';
import { useEffect } from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { compiledTools } from '@/compiledTools';
import { TOOL_ID } from '@/home/registry';
import { gated } from '@/home/ToolGate';
import { useBackOrHome } from '@/runtime/backOrHome';

const DronePanel = compiledTools.drone.screens.panel;

function DroneRoute() {
  const insets = useSafeAreaInsets();
  const markUsed = useLastTool((s) => s.markUsed);
  const goBack = useBackOrHome();

  useEffect(() => {
    markUsed(TOOL_ID.drone);
  }, [markUsed]);

  return <DronePanel insets={insets} onBack={goBack} />;
}

export default gated(TOOL_ID.drone, DroneRoute);
