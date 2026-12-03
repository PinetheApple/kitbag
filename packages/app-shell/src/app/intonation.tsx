import { useLastTool } from '@kitbag/core-state';
import { useEffect } from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { compiledTools } from '@/compiledTools';
import { TOOL_ID } from '@/home/registry';
import { gated } from '@/home/ToolGate';
import { useBackOrHome } from '@/runtime/backOrHome';

const IntonationTrainer = compiledTools.intonation.screens.trainer;

function IntonationRoute() {
  const insets = useSafeAreaInsets();
  const markUsed = useLastTool((s) => s.markUsed);
  const goBack = useBackOrHome();

  useEffect(() => {
    markUsed(TOOL_ID.intonation);
  }, [markUsed]);

  return <IntonationTrainer insets={insets} onBack={goBack} />;
}

export default gated(TOOL_ID.intonation, IntonationRoute);
