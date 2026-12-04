import type { IconName, ToolStatus, ToolTileSize } from '@kitbag/core-design';
import type { ToolCatalogue } from '@kitbag/core-native';
import type {
  CompiledToolManifest,
  HomeTileDescriptor,
  ToolPlugin,
} from '@kitbag/core-plugin-api';
import {
  installedHomeTile,
  toolSections,
  type AbsentTool,
  type LastToolTile,
  type ToolDataUsage,
} from '@kitbag/core-state';

import { toolName } from '../settings/toolsText.ts';
import { toolIcon } from '../toolIcon.ts';
import { TOOL_MANIFESTS } from '../toolManifests.ts';
import { TOOL_ID, TOOL_ROUTES } from './toolRoutes.ts';

export { TOOL_ID };

export type HomeLayout = ToolTileSize | 'row';

export type ToolOnTest = (toolId: string) => boolean;

// Paths only: expo-router mounts each screen from its file under src/app/.
export type ToolRoute = Pick<ToolPlugin['routes'][number], 'path'>;

// The fields §9.1's ToolPlugin already carries for Home, so the §9.2 registry
// can supply this list without the screen changing. No `homeTile` means the
// tool is not built: Home shows it muted, with nothing to open.
export interface HomeToolEntry extends Pick<ToolPlugin, 'id' | 'name'> {
  readonly routes: readonly ToolRoute[];
  readonly icon: IconName;
  readonly homeTile?: ToolPlugin['homeTile'];
  readonly layout: HomeLayout;
  readonly summary?: string;
  readonly shortcut?: boolean;
  readonly kept?: ToolDataUsage;
}

const CORE_SUMMARY = 'Core';
const DOWNLOADED_LAYOUT: HomeLayout = '1x1';

const routesOf = (
  group: Readonly<Record<string, string>>,
): readonly ToolRoute[] => Object.values(group).map((path) => ({ path }));

export function withSummary<T extends object>(
  value: T,
  summary: string | null | undefined,
): T | (T & { readonly summary: string }) {
  return summary === null || summary === undefined
    ? value
    : { ...value, summary };
}

function manifestEntry(
  manifest: CompiledToolManifest & { readonly icon: IconName },
  layout: HomeLayout,
): BuiltTool {
  const { id, name, icon, routes } = manifest;
  const homeTile = { label: name, route: routes.home };
  const entry = { id, name, icon, routes: routesOf(routes), homeTile, layout };
  return withSummary(entry, manifest.summary);
}

function ifCompiled(
  manifest: (CompiledToolManifest & { readonly icon: IconName }) | undefined,
  layout: HomeLayout,
): BuiltTool[] {
  return manifest === undefined ? [] : [manifestEntry(manifest, layout)];
}

export const HOME_TOOLS: readonly HomeToolEntry[] = [
  {
    id: TOOL_ID.metronome,
    name: 'Metronome',
    icon: 'metronome',
    routes: routesOf(TOOL_ROUTES.metronome),
    homeTile: { label: 'Metronome', route: TOOL_ROUTES.metronome.home },
    layout: '1x1',
    summary: CORE_SUMMARY,
  },
  { ...manifestEntry(TOOL_MANIFESTS.tuner, '1x1'), summary: CORE_SUMMARY },
  manifestEntry(TOOL_MANIFESTS.library, '1x1'),
  manifestEntry(TOOL_MANIFESTS.stems, '1x1'),
  manifestEntry(TOOL_MANIFESTS.drone, '1x1'),
  manifestEntry(TOOL_MANIFESTS.intonation, '1x1'),
  ...ifCompiled(TOOL_MANIFESTS.earTrainer, '1x1'),
  manifestEntry(TOOL_MANIFESTS.sync, 'row'),
  {
    id: TOOL_ID.practiceHistory,
    name: 'Practice history',
    icon: 'practice',
    routes: routesOf(TOOL_ROUTES.practiceHistory),
    homeTile: {
      label: 'Practice history',
      route: TOOL_ROUTES.practiceHistory.home,
    },
    layout: '1x1',
    shortcut: true,
  },
];

export interface BuiltTool extends HomeToolEntry {
  readonly homeTile: HomeTileDescriptor;
}

export const BUILT_TOOLS: readonly BuiltTool[] = HOME_TOOLS.filter(
  (tool): tool is BuiltTool =>
    tool.homeTile !== undefined && tool.shortcut !== true,
);

export const BUILT_TOOL_IDS: readonly string[] = BUILT_TOOLS.map((t) => t.id);

export const HOME_TOOL_IDS: readonly string[] = HOME_TOOLS.map((t) => t.id);

export const STARTS_ON_TOOL_IDS: readonly string[] = [TOOL_ID.metronome];

const isStartsOn = (tool: BuiltTool) => STARTS_ON_TOOL_IDS.includes(tool.id);

const COMPILED_MANIFESTS: readonly (CompiledToolManifest & {
  readonly icon: IconName;
})[] = Object.values(TOOL_MANIFESTS);

function inThisBuildRow(tool: BuiltTool): BuiltTool {
  const manifest = COMPILED_MANIFESTS.find((m) => m.id === tool.id);
  return manifest === undefined ? tool : manifestEntry(manifest, tool.layout);
}

export const STARTS_ON_TOOLS: readonly BuiltTool[] =
  BUILT_TOOLS.filter(isStartsOn);

export const IN_THIS_BUILD_TOOLS: readonly BuiltTool[] = BUILT_TOOLS.filter(
  (tool) => !isStartsOn(tool),
).map(inThisBuildRow);

// Frozen: the built tools of every version before switches were stored on first launch.
export const TOOL_IDS_BEFORE_SWITCH_TRACKING: readonly string[] = [
  TOOL_ID.metronome,
  TOOL_ID.tuner,
  TOOL_ID.library,
  TOOL_ID.stems,
  TOOL_ID.sync,
];

export function downloadedHomeTools(
  catalogue: ToolCatalogue,
  builtIds: readonly string[],
): BuiltTool[] {
  return toolSections(builtIds, catalogue).downloaded.flatMap((tool) => {
    const homeTile = installedHomeTile(tool);
    const manifest = tool.installedManifest;
    if (homeTile === null || manifest === null) return [];
    const entry = {
      id: tool.toolId,
      name: manifest.name,
      icon: toolIcon(manifest.icon),
      routes: manifest.routes.map((path) => ({ path })),
      homeTile,
      layout: DOWNLOADED_LAYOUT,
    };
    return [withSummary(entry, manifest.summary ?? tool.summary)];
  });
}

export function absentHomeTools(
  absent: readonly AbsentTool[],
): HomeToolEntry[] {
  return absent.map(({ tool, data }) => ({
    id: tool.toolId,
    name: toolName(tool),
    icon: toolIcon(tool.icon),
    routes: [],
    layout: DOWNLOADED_LAYOUT,
    kept: data,
  }));
}

export function lastToolTile(
  catalogue: ToolCatalogue,
  toolId: string,
): LastToolTile | undefined {
  const tool = downloadedHomeTools(catalogue, BUILT_TOOL_IDS).find(
    (entry) => entry.id === toolId,
  );
  if (tool === undefined) return undefined;
  const { name, icon, homeTile, summary } = tool;
  return withSummary({ name, icon, route: homeTile.route }, summary);
}

function rememberedTool(toolId: string, tile: LastToolTile): BuiltTool {
  const { name, route } = tile;
  const entry = {
    id: toolId,
    name,
    icon: toolIcon(tile.icon),
    routes: [{ path: route }],
    homeTile: { label: name, route },
    layout: DOWNLOADED_LAYOUT,
  };
  return withSummary(entry, tile.summary);
}

export function hasHomeTile(tool: HomeToolEntry): tool is BuiltTool {
  return tool.homeTile !== undefined;
}

export function toolStatus(tool: HomeToolEntry): ToolStatus {
  if (tool.kept !== undefined) return 'absent';
  return tool.homeTile === undefined ? 'upcoming' : 'ready';
}

export function continueTarget(
  lastToolId: string | undefined,
  tools: readonly HomeToolEntry[],
  isOn: ToolOnTest,
  remembered?: LastToolTile,
): HomeToolEntry | undefined {
  if (lastToolId === undefined || !isOn(lastToolId)) return undefined;
  const listed = tools.find(
    (t) => t.id === lastToolId && t.homeTile !== undefined,
  );
  if (listed !== undefined || remembered === undefined) return listed;
  return rememberedTool(lastToolId, remembered);
}
