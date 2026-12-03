import type { IconName, ToolStatus, ToolTileSize } from '@kitbag/core-design';
import type {
  CompiledToolManifest,
  HomeTileDescriptor,
  ToolPlugin,
} from '@kitbag/core-plugin-api';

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
}

const CORE_SUMMARY = 'Core';

const routesOf = (
  group: Readonly<Record<string, string>>,
): readonly ToolRoute[] => Object.values(group).map((path) => ({ path }));

function manifestEntry(
  manifest: CompiledToolManifest & { readonly icon: IconName },
  layout: HomeLayout,
): HomeToolEntry {
  const { id, name, icon, routes } = manifest;
  const homeTile = { label: name, route: routes.home };
  const entry = { id, name, icon, routes: routesOf(routes), homeTile, layout };
  return manifest.summary === undefined
    ? entry
    : { ...entry, summary: manifest.summary };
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
  manifestEntry(TOOL_MANIFESTS.earTrainer, '1x1'),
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

// Frozen: the built tools of every version before switches were stored on first launch.
export const TOOL_IDS_BEFORE_SWITCH_TRACKING: readonly string[] = [
  TOOL_ID.metronome,
  TOOL_ID.tuner,
  TOOL_ID.library,
  TOOL_ID.stems,
  TOOL_ID.sync,
];

export function hasHomeTile(tool: HomeToolEntry): tool is BuiltTool {
  return tool.homeTile !== undefined;
}

export function toolStatus(tool: HomeToolEntry): ToolStatus {
  return tool.homeTile === undefined ? 'upcoming' : 'ready';
}

export function continueTarget(
  lastToolId: string | undefined,
  tools: readonly HomeToolEntry[],
  isOn: ToolOnTest,
): HomeToolEntry | undefined {
  if (lastToolId === undefined || !isOn(lastToolId)) return undefined;
  return tools.find((t) => t.id === lastToolId && t.homeTile !== undefined);
}
