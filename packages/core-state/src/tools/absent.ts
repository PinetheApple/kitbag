import type { ToolCatalogue, ToolCatalogueTool } from '@kitbag/core-native';

import {
  isListed,
  isOnPhone,
  NO_TOOL_DATA,
  toolSections,
  type ToolDataUsage,
  type ToolDataUsageById,
} from './catalogue.ts';

const SWITCH_ON = 'true';
const SWITCH_OFF = 'false';

export interface AbsentTool {
  readonly tool: ToolCatalogueTool;
  readonly data: ToolDataUsage;
}

export interface ToolUseHistory {
  readonly storedSwitch: (toolId: string) => string | undefined;
  readonly builtBeforeTracking: readonly string[];
  readonly data: ToolDataUsageById;
}

export function hadTool(toolId: string, history: ToolUseHistory): boolean {
  const stored = history.storedSwitch(toolId);
  if (stored === SWITCH_OFF) return false;
  if (stored === SWITCH_ON) return true;
  if ((history.data[toolId] ?? NO_TOOL_DATA).items > 0) return true;
  return stored === undefined && history.builtBeforeTracking.includes(toolId);
}

export function absentTools(
  catalogue: ToolCatalogue | null,
  builtIds: readonly string[],
  history: ToolUseHistory,
): readonly AbsentTool[] {
  return toolSections(builtIds, catalogue)
    .toDownload.filter(
      (tool) =>
        isListed(tool) && !isOnPhone(tool) && hadTool(tool.toolId, history),
    )
    .map((tool) => ({
      tool,
      data: history.data[tool.toolId] ?? NO_TOOL_DATA,
    }));
}
