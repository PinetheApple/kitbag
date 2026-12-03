import { useToolBreaker, useToolInstall, useTools } from '@kitbag/core-state';
import { useCallback } from 'react';

import { toolSwitchStep } from './toolsText.ts';

export function useSwitchTool(): (toolId: string, on: boolean) => string {
  const off = useTools((s) => s.off);
  const setOff = useTools((s) => s.setOff);
  const resetBreaker = useToolBreaker((s) => s.reset);
  const refresh = useToolInstall((s) => s.refresh);
  return useCallback(
    (toolId: string, on: boolean) => {
      const step = toolSwitchStep(off, toolId, on);
      setOff(step.off);
      if (on) {
        resetBreaker(toolId);
        void refresh();
      }
      return step.note;
    },
    [off, setOff, resetBreaker, refresh],
  );
}
