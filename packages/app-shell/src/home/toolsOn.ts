import { toolsOn, useTools } from '@kitbag/core-state';
import { useMemo } from 'react';

import { BUILT_TOOL_IDS, HOME_TOOLS, type ToolOnTest } from './registry.ts';

const COMPILED_IN_IDS = HOME_TOOLS.map((tool) => tool.id);

export function toolOnTest(off: readonly string[]): ToolOnTest {
  const on = toolsOn(BUILT_TOOL_IDS, off);
  return (toolId) => {
    if (BUILT_TOOL_IDS.includes(toolId)) return on.includes(toolId);
    return COMPILED_IN_IDS.includes(toolId) || !off.includes(toolId);
  };
}

export function useToolOn(): ToolOnTest {
  const off = useTools((s) => s.off);
  return useMemo(() => toolOnTest(off), [off]);
}
