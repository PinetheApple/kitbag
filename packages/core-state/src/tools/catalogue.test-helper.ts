import type {
  ToolCatalogue,
  ToolCatalogueTool,
  ToolInstalledManifest,
} from '@kitbag/core-native';

export const BUILT = ['metronome', 'tuner'];

export const UNLISTED = 'gone';

export function catalogue(tools: readonly ToolCatalogueTool[]): ToolCatalogue {
  return {
    hostVersionName: '0.31.0',
    indexProblem: null,
    highWaterProblem: null,
    tools,
  };
}

export function tool(
  toolId: string,
  installedVersion: string | null = null,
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
    installedVersion,
    installedManifestSha256: null,
    installedBytes: installedVersion === null ? 0 : 3000,
    installedProblem: null,
    highWaterVersion: null,
    installedManifest: null,
  };
}

export function manifest(
  overrides: Partial<ToolInstalledManifest> = {},
): ToolInstalledManifest {
  return {
    name: 'Drone',
    icon: 'sound',
    summary: null,
    routes: ['/t/drone'],
    homeTile: { label: 'Drone', route: '/t/drone' },
    requires: [],
    capabilities: [],
    unpackedBytes: 2_600_000,
    builtWith: '0.31.0',
    changelog: null,
    ...overrides,
  };
}
