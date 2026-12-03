import { isInstalled, toolSections } from '@kitbag/core-state';
import type {
  ToolCatalogue,
  ToolCatalogueTool,
  ToolInstalledManifest,
} from '@kitbag/core-native';
import type {
  PluginScreen,
  RouteDescriptor,
  ToolPlugin,
} from '@kitbag/core-plugin-api';

import {
  ROUTE_PARAM_SEGMENT,
  TOOL_ROUTE_PREFIX,
} from '@/toolHost/bundleContract';

const SEPARATOR = '/';
const PARAM_SEGMENT = new RegExp(`^${ROUTE_PARAM_SEGMENT}$`);
const NOT_FOUND = -1;
const A_FIRST = -1;
const B_FIRST = 1;
const TIED = 0;

interface Match {
  readonly screen: PluginScreen;
  readonly pattern: readonly string[];
}

function ownSegments(id: string, route: string): readonly string[] | undefined {
  const root = `${TOOL_ROUTE_PREFIX}${id}`;
  if (route === root) return [];
  if (!route.startsWith(root + SEPARATOR)) return undefined;
  return route.slice(root.length + SEPARATOR.length).split(SEPARATOR);
}

function isParam(segment: string): boolean {
  return PARAM_SEGMENT.test(segment);
}

function matches(
  pattern: readonly string[],
  segments: readonly string[],
): boolean {
  return (
    pattern.length === segments.length &&
    pattern.every((part, at) => {
      const segment = segments[at] ?? '';
      return isParam(part) ? segment !== '' : part === segment;
    })
  );
}

function staticFirst(a: Match, b: Match): number {
  const at = a.pattern.findIndex(
    (part, index) => isParam(part) !== isParam(b.pattern[index] ?? ''),
  );
  if (at === NOT_FOUND) return TIED;
  return isParam(a.pattern[at] ?? '') ? B_FIRST : A_FIRST;
}

function isRoute(route: unknown): route is RouteDescriptor {
  return (
    typeof route === 'object' &&
    route !== null &&
    typeof Reflect.get(route, 'path') === 'string' &&
    typeof Reflect.get(route, 'screen') === 'function'
  );
}

export function findDownloadedTool(
  catalogue: ToolCatalogue,
  builtIds: readonly string[],
  id: string,
): ToolCatalogueTool | undefined {
  return toolSections(builtIds, catalogue).downloaded.find(
    (entry) => entry.toolId === id,
  );
}

export function installedManifestOf(
  tool: ToolCatalogueTool | undefined,
): ToolInstalledManifest | undefined {
  return tool !== undefined && isInstalled(tool)
    ? (tool.installedManifest ?? undefined)
    : undefined;
}

export function findInstalledManifest(
  catalogue: ToolCatalogue,
  builtIds: readonly string[],
  id: string,
): ToolInstalledManifest | undefined {
  return installedManifestOf(findDownloadedTool(catalogue, builtIds, id));
}

export function routesDeclared(
  plugin: ToolPlugin,
  manifestRoutes: readonly string[],
): boolean {
  const routes: unknown = plugin.routes;
  return (
    Array.isArray(routes) &&
    routes.every(
      (route: unknown) =>
        isRoute(route) &&
        manifestRoutes.includes(route.path) &&
        ownSegments(plugin.id, route.path) !== undefined,
    )
  );
}

export function screenFor(
  plugin: ToolPlugin,
  segments: readonly string[],
): PluginScreen | undefined {
  return plugin.routes
    .flatMap(({ path, screen }): Match[] => {
      const pattern = ownSegments(plugin.id, path);
      return pattern !== undefined && matches(pattern, segments)
        ? [{ screen, pattern }]
        : [];
    })
    .sort(staticFirst)[0]?.screen;
}
