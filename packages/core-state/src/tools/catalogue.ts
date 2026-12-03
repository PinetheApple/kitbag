import { utf8ByteLength } from '@kitbag/core-db';
import {
  KB_TOOL_DOWNLOADS,
  KB_TOOL_REJECTION,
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

export function isInstalled(tool: ToolCatalogueTool): boolean {
  return tool.installedVersion !== null && tool.installedProblem === null;
}

export function isBrokenInstall(tool: ToolCatalogueTool): boolean {
  return tool.installedProblem !== null;
}

export function isListed(tool: ToolCatalogueTool): boolean {
  return tool.version !== null;
}

export function isIncompatible(tool: ToolCatalogueTool): boolean {
  return tool.installedProblem === KB_TOOL_REJECTION.incompatible;
}

export function addsToMetronome(tool: ToolCatalogueTool): boolean {
  return isInstalled(tool) && tool.installedManifest?.homeTile === null;
}

export function installedHomeTile(
  tool: ToolCatalogueTool,
): ToolInstalledManifest['homeTile'] {
  return isInstalled(tool) ? (tool.installedManifest?.homeTile ?? null) : null;
}

function isOnPhone(tool: ToolCatalogueTool): boolean {
  return isInstalled(tool) || isBrokenInstall(tool);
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

const NOTHING_STOPPED: readonly string[] = [];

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
