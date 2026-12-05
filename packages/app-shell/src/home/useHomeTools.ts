import type { ToolCatalogue } from '@kitbag/core-native';
import {
  absentTools,
  toolSections,
  useToolBreaker,
  useToolBridge,
  useToolInstall,
  useTools,
  type AbsentTool,
} from '@kitbag/core-state';
import { useMemo } from 'react';

import {
  absentHomeTools,
  BUILT_TOOL_IDS,
  downloadedHomeTools,
  HOME_TOOL_IDS,
  HOME_TOOLS,
  TOOL_IDS_BEFORE_SWITCH_TRACKING,
  type HomeToolEntry,
} from './registry.ts';

export interface HomeTools {
  readonly tools: readonly HomeToolEntry[];
  readonly ready: boolean;
  readonly onPhone: readonly string[];
}

const BEFORE_READ: HomeTools = {
  tools: HOME_TOOLS,
  ready: false,
  onPhone: HOME_TOOL_IDS,
};

const NO_ABSENT: readonly AbsentTool[] = [];

export function homeTools(
  catalogue: ToolCatalogue | null,
  breakerLoaded: boolean,
  absent: readonly AbsentTool[] = NO_ABSENT,
): HomeTools {
  if (catalogue === null || !breakerLoaded) return BEFORE_READ;
  const downloaded = toolSections(BUILT_TOOL_IDS, catalogue).downloaded;
  const kept = absentHomeTools(absent);
  return {
    tools: [
      ...HOME_TOOLS,
      ...downloadedHomeTools(catalogue, BUILT_TOOL_IDS),
      ...kept,
    ],
    ready: true,
    onPhone: [
      ...HOME_TOOL_IDS,
      ...downloaded.map((tool) => tool.toolId),
      ...kept.map((tool) => tool.id),
    ],
  };
}

export function useAbsentTools(): readonly AbsentTool[] {
  const catalogue = useToolInstall((s) => s.catalogue);
  const data = useToolInstall((s) => s.data);
  const storedSwitch = useTools((s) => s.storedSwitch);
  const freshInstall = useTools((s) => s.freshInstall);
  const bridging = useToolBridge((s) => s.bridging);
  return useMemo(
    () =>
      absentTools(
        catalogue,
        BUILT_TOOL_IDS,
        {
          storedSwitch,
          builtBeforeTracking: TOOL_IDS_BEFORE_SWITCH_TRACKING,
          freshInstall,
          data,
        },
        bridging,
      ),
    [catalogue, data, storedSwitch, freshInstall, bridging],
  );
}

export function useHomeTools(): HomeTools {
  const catalogue = useToolInstall((s) => s.catalogue);
  const breakerLoaded = useToolBreaker((s) => s.loaded);
  const absent = useAbsentTools();
  return useMemo(
    () => homeTools(catalogue, breakerLoaded, absent),
    [catalogue, breakerLoaded, absent],
  );
}
