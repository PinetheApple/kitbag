import type { ToolCatalogueTool } from '@kitbag/core-native';

export function catalogueTool(
  toolId: string,
  overrides: Partial<ToolCatalogueTool> = {},
): ToolCatalogueTool {
  return {
    toolId,
    name: toolId,
    icon: null,
    summary: null,
    version: '1.0.0',
    sizeBytes: 1000,
    capabilities: [],
    installedVersion: null,
    installedManifestSha256: null,
    installedBytes: 0,
    installedProblem: null,
    highWaterVersion: null,
    ...overrides,
  };
}
