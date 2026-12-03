import { toolsOn, useToolBreaker, useTools } from '@kitbag/core-state';
import { useMemo } from 'react';

import { BUILT_TOOL_IDS, HOME_TOOL_IDS, type ToolOnTest } from './registry.ts';

export function toolOnTest(
  off: readonly string[],
  stopped: readonly string[],
): ToolOnTest {
  const on = toolsOn(BUILT_TOOL_IDS, off);
  return (toolId) => {
    if (stopped.includes(toolId)) return false;
    if (BUILT_TOOL_IDS.includes(toolId)) return on.includes(toolId);
    return HOME_TOOL_IDS.includes(toolId) || !off.includes(toolId);
  };
}

export function resumeTest(
  isOn: ToolOnTest,
  diedLoading: readonly string[],
): ToolOnTest {
  return (toolId) => isOn(toolId) && !diedLoading.includes(toolId);
}

export function useToolOn(): ToolOnTest {
  const off = useTools((s) => s.off);
  const stopped = useToolBreaker((s) => s.stopped);
  return useMemo(() => toolOnTest(off, stopped), [off, stopped]);
}

export function useResumeTest(isOn: ToolOnTest): ToolOnTest {
  const diedLoading = useToolBreaker((s) => s.diedLoading);
  return useMemo(() => resumeTest(isOn, diedLoading), [isOn, diedLoading]);
}
