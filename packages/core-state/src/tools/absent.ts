import type { ToolCatalogue, ToolCatalogueTool } from '@kitbag/core-native';

import {
  isListed,
  isOnPhone,
  NO_TOOL_DATA,
  toolSections,
  type ToolDataUsage,
  type ToolDataUsageById,
} from './catalogue.ts';

export interface AbsentTool {
  readonly tool: ToolCatalogueTool;
  readonly data: ToolDataUsage;
}

export interface ToolUseHistory {
  readonly storedSwitch: (toolId: string) => boolean | undefined;
  readonly builtBeforeTracking: readonly string[];
  readonly freshInstall: boolean;
  readonly data: ToolDataUsageById;
}

export function hadTool(toolId: string, history: ToolUseHistory): boolean {
  const stored = history.storedSwitch(toolId);
  if (stored !== undefined) return stored;
  if ((history.data[toolId] ?? NO_TOOL_DATA).items > 0) return true;
  return !history.freshInstall && history.builtBeforeTracking.includes(toolId);
}

export function absentTools(
  catalogue: ToolCatalogue | null,
  builtIds: readonly string[],
  history: ToolUseHistory,
  bridging: readonly string[] = [],
): readonly AbsentTool[] {
  return toolSections(builtIds, catalogue)
    .toDownload.filter(
      (tool) =>
        isListed(tool) &&
        !isOnPhone(tool) &&
        !bridging.includes(tool.toolId) &&
        hadTool(tool.toolId, history),
    )
    .map((tool) => ({
      tool,
      data: history.data[tool.toolId] ?? NO_TOOL_DATA,
    }));
}
