import type { ToolCatalogue } from '@kitbag/core-native';
import {
  toolSections,
  useToolBreaker,
  useToolInstall,
} from '@kitbag/core-state';
import { useMemo } from 'react';

import {
  BUILT_TOOL_IDS,
  downloadedHomeTools,
  HOME_TOOL_IDS,
  HOME_TOOLS,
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

export function homeTools(
  catalogue: ToolCatalogue | null,
  breakerLoaded: boolean,
): HomeTools {
  if (catalogue === null || !breakerLoaded) return BEFORE_READ;
  const downloaded = toolSections(BUILT_TOOL_IDS, catalogue).downloaded;
  return {
    tools: [...HOME_TOOLS, ...downloadedHomeTools(catalogue, BUILT_TOOL_IDS)],
    ready: true,
    onPhone: [...HOME_TOOL_IDS, ...downloaded.map((tool) => tool.toolId)],
  };
}

export function useHomeTools(): HomeTools {
  const catalogue = useToolInstall((s) => s.catalogue);
  const breakerLoaded = useToolBreaker((s) => s.loaded);
  return useMemo(
    () => homeTools(catalogue, breakerLoaded),
    [catalogue, breakerLoaded],
  );
}
