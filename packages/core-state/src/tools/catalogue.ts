import { utf8ByteLength } from '@kitbag/core-db';
import {
  KB_TOOL_DOWNLOADS,
  KB_TOOL_LIFECYCLE,
  toolLifecycle,
  type ToolCatalogue,
  type ToolCatalogueTool,
  type ToolInstalledManifest,
} from '@kitbag/core-native';

import { toolsOn } from './switches.ts';

export interface ToolDataUsage {
  readonly bytes: number;
  readonly items: number;
}

export type ToolDataUsageById = Readonly<Record<string, ToolDataUsage>>;

export const NO_TOOL_DATA: ToolDataUsage = { bytes: 0, items: 0 };

export interface ToolSections {
  readonly builtIn: readonly string[];
  readonly downloaded: readonly ToolCatalogueTool[];
  readonly toDownload: readonly ToolCatalogueTool[];
}

export interface ToolCounts {
  readonly on: number;
  readonly toDownload: number;
}

export const DOWNLOAD_OFFER = {
  list: 'list',
  off: 'off',
} as const;

export type DownloadOfferKind =
  (typeof DOWNLOAD_OFFER)[keyof typeof DOWNLOAD_OFFER];

export interface DownloadOffer {
  readonly kind: DownloadOfferKind;
  readonly tools: readonly ToolCatalogueTool[];
}

const UNLOADABLE: readonly KB_TOOL_LIFECYCLE[] = [
  KB_TOOL_LIFECYCLE.needsUpdate,
  KB_TOOL_LIFECYCLE.pausedByKitbag,
];

const NOTHING_STOPPED: readonly string[] = [];

export function isStopped(
  tool: ToolCatalogueTool,
  stopped = NOTHING_STOPPED,
): boolean {
  return (
    stopped.includes(tool.toolId) ||
    toolLifecycle(tool)?.state === KB_TOOL_LIFECYCLE.stopped
  );
}

export function isRefusedToLoad(tool: ToolCatalogueTool): boolean {
  const lifecycle = toolLifecycle(tool);
  if (lifecycle === null) return false;
  if (lifecycle.state === KB_TOOL_LIFECYCLE.withdrawn)
    return lifecycle.replacementAvailable;
  return UNLOADABLE.includes(lifecycle.state);
}

export function isInstalled(tool: ToolCatalogueTool): boolean {
  return (
    tool.installedVersion !== null &&
    tool.installedProblem === null &&
    !isRefusedToLoad(tool)
  );
}

export function isBrokenInstall(tool: ToolCatalogueTool): boolean {
  return tool.installedProblem !== null;
}

export function isListed(tool: ToolCatalogueTool): boolean {
  return tool.version !== null;
}

export function addsToMetronome(tool: ToolCatalogueTool): boolean {
  return isInstalled(tool) && tool.installedManifest?.homeTile === null;
}

export function installedHomeTile(
  tool: ToolCatalogueTool,
): ToolInstalledManifest['homeTile'] {
  return isInstalled(tool) ? (tool.installedManifest?.homeTile ?? null) : null;
}

export function addsHomeTile(tool: ToolCatalogueTool): boolean {
  return isInstalled(tool)
    ? installedHomeTile(tool) !== null
    : tool.hasHomeTile === true;
}

export function isOnPhone(tool: ToolCatalogueTool): boolean {
  return isInstalled(tool) || isBrokenInstall(tool) || isRefusedToLoad(tool);
}

function downloadable(
  builtIds: readonly string[],
  catalogue: ToolCatalogue | null,
): readonly ToolCatalogueTool[] {
  return (catalogue?.tools ?? []).filter(
    (tool) => !builtIds.includes(tool.toolId),
  );
}

export function toolSections(
  builtIds: readonly string[],
  catalogue: ToolCatalogue | null,
): ToolSections {
  const tools = downloadable(builtIds, catalogue);
  return {
    builtIn: builtIds,
    downloaded: tools.filter(isOnPhone),
    toDownload: tools.filter((tool) => !isOnPhone(tool)),
  };
}

export function downloadOffer(
  builtIds: readonly string[],
  catalogue: ToolCatalogue | null,
  downloads: KB_TOOL_DOWNLOADS | null,
): DownloadOffer | null {
  if (catalogue?.indexProblem !== null) return null;
  const tools = toolSections(builtIds, catalogue).toDownload;
  if (tools.length === 0) return null;
  const kind =
    downloads === KB_TOOL_DOWNLOADS.off
      ? DOWNLOAD_OFFER.off
      : DOWNLOAD_OFFER.list;
  return { kind, tools };
}

export function onToolIds(
  sections: ToolSections,
  off: readonly string[],
  stopped = NOTHING_STOPPED,
): readonly string[] {
  const downloaded = sections.downloaded
    .filter(isInstalled)
    .map((tool) => tool.toolId)
    .filter((toolId) => !off.includes(toolId));
  return [...toolsOn(sections.builtIn, off), ...downloaded].filter(
    (toolId) => !stopped.includes(toolId),
  );
}

export function toolCounts(
  sections: ToolSections,
  off: readonly string[],
  stopped = NOTHING_STOPPED,
): ToolCounts {
  return {
    on: onToolIds(sections, off, stopped).length,
    toDownload: sections.toDownload.length,
  };
}

export function toolDataUsage(
  entries: readonly { readonly key: string; readonly value: string }[],
): ToolDataUsage {
  const bytes = entries.reduce(
    (sum, { key, value }) => sum + utf8ByteLength(key) + utf8ByteLength(value),
    0,
  );
  return { bytes, items: entries.length };
}

export function findTool(
  catalogue: ToolCatalogue | null,
  toolId: string,
): ToolCatalogueTool | undefined {
  return catalogue?.tools.find((tool) => tool.toolId === toolId);
}

interface RequirementWalk {
  readonly missing: string[];
  readonly unavailable: string[];
}

function walkRequirements(
  catalogue: ToolCatalogue | null,
  root: ToolCatalogueTool,
  builtIds: readonly string[],
): RequirementWalk {
  const walk: RequirementWalk = { missing: [], unavailable: [] };
  const visiting = new Set<string>([root.toolId]);
  const seen = new Set<string>();
  const unavailable = (toolId: string) => {
    if (!walk.unavailable.includes(toolId)) walk.unavailable.push(toolId);
  };
  const visit = (toolId: string) => {
    if (visiting.has(toolId)) {
      unavailable(toolId);
      return;
    }
    if (seen.has(toolId) || builtIds.includes(toolId)) return;
    seen.add(toolId);
    const required = findTool(catalogue, toolId);
    if (required !== undefined && isInstalled(required)) return;
    if (required === undefined || !isListed(required)) unavailable(toolId);
    else visitEach(required);
    walk.missing.push(toolId);
  };
  const visitEach = (tool: ToolCatalogueTool) => {
    visiting.add(tool.toolId);
    tool.requires.forEach(visit);
    visiting.delete(tool.toolId);
  };
  root.requires.forEach(visit);
  return walk;
}

export function missingRequirements(
  catalogue: ToolCatalogue | null,
  tool: ToolCatalogueTool,
  builtIds: readonly string[],
): readonly string[] {
  return walkRequirements(catalogue, tool, builtIds).missing;
}

export function unavailableRequirements(
  catalogue: ToolCatalogue | null,
  tool: ToolCatalogueTool,
  builtIds: readonly string[],
): readonly string[] {
  return walkRequirements(catalogue, tool, builtIds).unavailable;
}

export function dependentsOf(
  catalogue: ToolCatalogue | null,
  toolId: string,
): readonly ToolCatalogueTool[] {
  return (catalogue?.tools ?? []).filter(
    (tool) =>
      isInstalled(tool) &&
      (tool.installedManifest?.requires.includes(toolId) ?? false),
  );
}

export function installWithRequirementsBytes(
  catalogue: ToolCatalogue | null,
  tool: ToolCatalogueTool,
  builtIds: readonly string[],
): number {
  return missingRequirements(catalogue, tool, builtIds).reduce(
    (sum, toolId) => sum + (findTool(catalogue, toolId)?.sizeBytes ?? 0),
    tool.sizeBytes,
  );
}
