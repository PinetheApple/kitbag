import type { BadgeTone } from '@kitbag/core-design';
import {
  KB_TOOL_DOWNLOADS,
  KB_TOOL_LIFECYCLE,
  toolLifecycle,
  type ToolCatalogueTool,
} from '@kitbag/core-native';
import {
  isBrokenInstall,
  isInstalled,
  isListed,
  isOnPhone,
  isStopped,
  switchTool,
  TOOL_SWITCH,
  type ToolCounts,
  type ToolDataUsage,
} from '@kitbag/core-state';

import { BUILT_TOOL_IDS } from '../home/registry.ts';
import { formatBytes } from './bytes.ts';
import { SEPARATOR } from './separator.ts';

export const TOOLS_TITLE = 'Tools';
export const TOOLS_INTRO =
  'Turn a tool off to hide it everywhere. Nothing is deleted.';
export const TOOLS_NOTE =
  'Choose Home tiles with Edit on Home. Other tools are under More tools.';
export const LAST_ON_REASON =
  'One tool stays on, so Home has something to open.';
export const BUILT_IN_LABEL = 'Built in';
export const DOWNLOADED_LABEL = 'Downloaded';
export const TO_DOWNLOAD_LABEL = 'To download';
export const USED_BEFORE_LABEL = 'You used these before';
const INSTALL_ALL = 'Install all';
export const IN_THIS_BUILD_LABEL = 'In this build';
export const IN_THIS_BUILD_HINT =
  'Each starts off. Turning one on is how you add it.';
export const UPDATES_LABEL = 'Updates';
export const NEWER_KITBAG_BODY =
  'Tools ride Kitbag’s releases, so update Kitbag first, where you installed it. The tools then offer their updates here.';

const SHOWN_VERSION_PARTS = 2;

export function newerKitbagTitle(version: string): string {
  const shown = version.split('.').slice(0, SHOWN_VERSION_PARTS).join('.');
  return `Kitbag ${shown} is out`;
}

export function toDownload(amount: string): string {
  return `${amount} to download`;
}
export const DOWNLOADS_OFF_NOTE =
  'Tool downloads are off. These tools are not on this phone. Turn on downloads to install one.';

export const NOT_INSTALLED = 'Not installed';
export const FAILED_CHECK = 'Failed its check';
export const NEEDS_UPDATE = 'Needs update';
export const PAUSED_BY_KITBAG = 'Paused by Kitbag';
export const WITHDRAWN = 'Withdrawn';
export const STOPPED = 'Stopped';

export interface LifecycleBadge {
  readonly label: string;
  readonly tone: BadgeTone;
}

export const STOPPED_BADGE: LifecycleBadge = {
  label: STOPPED,
  tone: 'warning',
};

const LIFECYCLE_BADGE: Readonly<Record<KB_TOOL_LIFECYCLE, LifecycleBadge>> = {
  [KB_TOOL_LIFECYCLE.needsUpdate]: { label: NEEDS_UPDATE, tone: 'warning' },
  [KB_TOOL_LIFECYCLE.pausedByKitbag]: {
    label: PAUSED_BY_KITBAG,
    tone: 'warning',
  },
  [KB_TOOL_LIFECYCLE.stopped]: STOPPED_BADGE,
  [KB_TOOL_LIFECYCLE.withdrawn]: { label: WITHDRAWN, tone: 'danger' },
};

export function lifecycleBadge(tool: ToolCatalogueTool): LifecycleBadge | null {
  const state = toolLifecycle(tool)?.state;
  return state === undefined ? null : LIFECYCLE_BADGE[state];
}

export function joined(...parts: readonly string[]): string {
  return parts.join(` ${SEPARATOR} `);
}

export function toolsRowSummary(
  counts: ToolCounts,
  downloads: KB_TOOL_DOWNLOADS | null,
): string {
  const on = `${String(counts.on)} on`;
  return downloads === KB_TOOL_DOWNLOADS.on
    ? joined(on, toDownload(String(counts.toDownload)))
    : on;
}

export function sizeOnPhoneBytes(tool: ToolCatalogueTool): number | null {
  if (isBrokenInstall(tool)) return null;
  if (isOnPhone(tool)) return tool.installedBytes;
  return isListed(tool) ? tool.sizeBytes : null;
}

function installStatus(tool: ToolCatalogueTool, stopped: boolean): string {
  const version = tool.installedVersion ?? '';
  if (stopped) return STOPPED;
  if (isInstalled(tool)) return version;
  const badge = lifecycleBadge(tool);
  if (badge !== null) return badge.label;
  return isBrokenInstall(tool) ? FAILED_CHECK : version;
}

export function downloadedSubtitle(
  tool: ToolCatalogueTool,
  stopped = isStopped(tool),
): string {
  return joined(installStatus(tool, stopped), formatBytes(tool.installedBytes));
}

export function toDownloadSubtitle(
  tool: ToolCatalogueTool,
  data: ToolDataUsage,
): string {
  const size = formatBytes(tool.sizeBytes);
  if (data.items > 0)
    return joined(size, NOT_INSTALLED, `data kept, ${formatBytes(data.bytes)}`);
  return tool.summary === null ? size : joined(size, tool.summary);
}

export function toolName(tool: ToolCatalogueTool): string {
  return tool.installedManifest?.name ?? tool.name ?? tool.toolId;
}

export function toolSummary(tool: ToolCatalogueTool): string | null {
  return tool.installedManifest?.summary ?? tool.summary;
}

export function removedNotice(name: string, dataKept: boolean): string {
  return dataKept ? `${name} removed. Its data is kept.` : `${name} removed.`;
}

export interface ToolSwitchStep {
  readonly off: readonly string[];
  readonly note: string;
}

export function toolSwitchStep(
  off: readonly string[],
  toolId: string,
  on: boolean,
): ToolSwitchStep {
  if (!BUILT_TOOL_IDS.includes(toolId)) {
    const others = off.filter((id) => id !== toolId);
    return { off: on ? others : [...others, toolId], note: TOOLS_NOTE };
  }
  const result = switchTool(off, BUILT_TOOL_IDS, toolId, on);
  return {
    off: result.off,
    note: result.outcome === TOOL_SWITCH.lastOn ? LAST_ON_REASON : TOOLS_NOTE,
  };
}

export function installAllLabel(sizeBytes: number): string {
  return joined(INSTALL_ALL, formatBytes(sizeBytes));
}
