import type {
  ToolCatalogue,
  ToolCatalogueTool,
  ToolInstalledManifest,
} from '@kitbag/core-native';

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
    unpackedBytes: 0,
    requires: [],
    installedVersion: null,
    installedManifestSha256: null,
    installedBytes: 0,
    installedProblem: null,
    highWaterVersion: null,
    installedManifest: null,
    ...overrides,
  };
}

export function installedManifest(
  overrides: Partial<ToolInstalledManifest> = {},
): ToolInstalledManifest {
  return {
    name: 'Practice recorder',
    icon: 'mic',
    summary: null,
    routes: ['/t/recorder'],
    homeTile: { label: 'Practice recorder', route: '/t/recorder' },
    requires: [],
    capabilities: [],
    unpackedBytes: 0,
    builtWith: '0.31.0',
    changelog: null,
    ...overrides,
  };
}

export function catalogue(
  tool: ToolCatalogueTool,
  others: readonly ToolCatalogueTool[] = [],
): ToolCatalogue {
  return {
    hostVersionName: '0.31.0',
    indexProblem: null,
    highWaterProblem: null,
    tools: [tool, ...others],
  };
}
