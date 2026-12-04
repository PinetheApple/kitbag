import type { IconName } from '@kitbag/core-design';
import {
  KB_TOOL_DOWNLOADS,
  KB_TOOL_INSTALL_STAGE,
  KB_TOOL_LIFECYCLE,
  toolLifecycle,
  type ToolCatalogue,
  type ToolCatalogueTool,
} from '@kitbag/core-native';
import {
  addsHomeTile,
  findTool,
  INSTALL_FAILURE,
  installFailure,
  isBrokenInstall,
  isFinished,
  isInstalled,
  isListed,
  isOnPhone,
  missingRequirements,
  unavailableRequirements,
  type InstallFailure,
  type ToolDataUsage,
  type ToolJob,
} from '@kitbag/core-state';

import { toolIcon } from '../toolIcon.ts';
import { toolName } from './toolsText.ts';

export const PAGE_DOCK = {
  install: 'install',
  optIn: 'optIn',
  downloading: 'downloading',
  checking: 'checking',
  installing: 'installing',
  done: 'done',
  retry: 'retry',
  remove: 'remove',
  reinstall: 'reinstall',
  unavailable: 'unavailable',
} as const;

export type PageDock = (typeof PAGE_DOCK)[keyof typeof PAGE_DOCK];

export const INSTALLED_CARD = 'installed';

export type PageCard =
  | typeof INSTALLED_CARD
  | Exclude<InstallFailure, typeof INSTALL_FAILURE.downloadsOff>;

export const NEED_STATE = {
  missing: 'missing',
  onPhone: 'onPhone',
  unavailable: 'unavailable',
  running: 'running',
} as const;

export type NeedState = (typeof NEED_STATE)[keyof typeof NEED_STATE];

export interface NeedRow {
  readonly toolId: string;
  readonly name: string;
  readonly icon: IconName;
  readonly state: NeedState;
  readonly sizeBytes: number;
  readonly hasTile: boolean;
  readonly job: ToolJob | undefined;
}

export interface BuiltToolInfo {
  readonly id: string;
  readonly name: string;
  readonly icon: IconName;
}

export interface ToolPageModel {
  readonly installed: boolean;
  readonly card: PageCard | null;
  readonly dock: PageDock;
  readonly keptData: ToolDataUsage | null;
  readonly needs: readonly NeedRow[];
  readonly requirement: NeedRow | null;
}

const NO_NEEDS: readonly NeedRow[] = [];

export function catalogueToolIcon(tool: ToolCatalogueTool): IconName {
  return toolIcon(tool.installedManifest?.icon ?? tool.icon);
}

interface NeedLists {
  readonly missing: readonly string[];
  readonly unavailable: readonly string[];
}

function needState(
  toolId: string,
  job: ToolJob | undefined,
  lists: NeedLists,
): NeedState {
  if (job !== undefined && !isFinished(job)) return NEED_STATE.running;
  if (lists.unavailable.includes(toolId)) return NEED_STATE.unavailable;
  if (lists.missing.includes(toolId)) return NEED_STATE.missing;
  return NEED_STATE.onPhone;
}

type NeedLooks = Pick<NeedRow, 'name' | 'icon' | 'sizeBytes' | 'hasTile'>;

function needLooks(
  toolId: string,
  required: ToolCatalogueTool | undefined,
  built: BuiltToolInfo | undefined,
): NeedLooks {
  if (required !== undefined)
    return {
      name: toolName(required),
      icon: catalogueToolIcon(required),
      sizeBytes: required.sizeBytes,
      hasTile: addsHomeTile(required),
    };
  return {
    name: built?.name ?? toolId,
    icon: built?.icon ?? toolIcon(null),
    sizeBytes: 0,
    hasTile: built !== undefined,
  };
}

export function needRows(
  catalogue: ToolCatalogue | null,
  tool: ToolCatalogueTool,
  built: readonly BuiltToolInfo[],
  jobs: Readonly<Record<string, ToolJob>>,
): readonly NeedRow[] {
  const builtIds = built.map((entry) => entry.id);
  const lists: NeedLists = {
    missing: missingRequirements(catalogue, tool, builtIds),
    unavailable: unavailableRequirements(catalogue, tool, builtIds),
  };
  return tool.requires.map((toolId) => {
    const job = jobs[toolId];
    const entry = built.find((candidate) => candidate.id === toolId);
    const looks = needLooks(toolId, findTool(catalogue, toolId), entry);
    return { toolId, ...looks, state: needState(toolId, job, lists), job };
  });
}

const RUNNING_DOCK: Readonly<Record<string, PageDock>> = {
  [KB_TOOL_INSTALL_STAGE.downloading]: PAGE_DOCK.downloading,
  [KB_TOOL_INSTALL_STAGE.retrying]: PAGE_DOCK.downloading,
  [KB_TOOL_INSTALL_STAGE.checking]: PAGE_DOCK.checking,
  [KB_TOOL_INSTALL_STAGE.installing]: PAGE_DOCK.installing,
};

function failedPage(
  job: ToolJob,
  downloads: KB_TOOL_DOWNLOADS | null,
  idle: PageDock,
): Pick<ToolPageModel, 'card' | 'dock'> {
  const failure = installFailure(job.failure);
  if (failure === INSTALL_FAILURE.downloadsOff)
    return {
      card: null,
      dock: downloads === KB_TOOL_DOWNLOADS.on ? idle : PAGE_DOCK.optIn,
    };
  if (failure === INSTALL_FAILURE.offline) return { card: failure, dock: idle };
  return { card: failure, dock: PAGE_DOCK.retry };
}

function canReinstall(tool: ToolCatalogueTool): boolean {
  if (!isListed(tool)) return false;
  const withdrawn = toolLifecycle(tool)?.state === KB_TOOL_LIFECYCLE.withdrawn;
  return withdrawn || isBrokenInstall(tool);
}

interface PageInputs {
  readonly tool: ToolCatalogueTool;
  readonly downloads: KB_TOOL_DOWNLOADS | null;
  readonly needs: readonly NeedRow[];
}

function idleDock({ tool, downloads, needs }: PageInputs): PageDock {
  if (isInstalled(tool)) return PAGE_DOCK.remove;
  if (isOnPhone(tool))
    return canReinstall(tool) ? PAGE_DOCK.reinstall : PAGE_DOCK.remove;
  if (downloads === KB_TOOL_DOWNLOADS.off) return PAGE_DOCK.optIn;
  return needs.some((need) => need.state === NEED_STATE.unavailable)
    ? PAGE_DOCK.unavailable
    : PAGE_DOCK.install;
}

function runningDock(job: ToolJob): PageDock {
  return RUNNING_DOCK[job.stage] ?? PAGE_DOCK.downloading;
}

function jobPage(
  inputs: PageInputs,
  job: ToolJob | undefined,
  requirement: NeedRow | null,
): Pick<ToolPageModel, 'card' | 'dock'> {
  if (job === undefined) return { card: null, dock: idleDock(inputs) };
  if (!isFinished(job))
    return { card: null, dock: runningDock(requirement?.job ?? job) };
  if (job.stage === KB_TOOL_INSTALL_STAGE.installed)
    return { card: INSTALLED_CARD, dock: PAGE_DOCK.done };
  return failedPage(job, inputs.downloads, idleDock(inputs));
}

function runningRequirement(
  needs: readonly NeedRow[],
  running: boolean,
): NeedRow | null {
  if (!running) return null;
  return needs.find((need) => need.state === NEED_STATE.running) ?? null;
}

export function toolPageModel(
  tool: ToolCatalogueTool,
  job: ToolJob | undefined,
  downloads: KB_TOOL_DOWNLOADS | null,
  data: ToolDataUsage,
  needs: readonly NeedRow[] = NO_NEEDS,
): ToolPageModel {
  const running = job !== undefined && !isFinished(job);
  const requirement = runningRequirement(needs, running);
  const page = jobPage({ tool, downloads, needs }, job, requirement);
  const installed = isInstalled(tool) || page.card === INSTALLED_CARD;
  const kept = !installed && !running && !isOnPhone(tool) && data.items > 0;
  return {
    ...page,
    installed,
    keptData: kept ? data : null,
    needs: installed ? NO_NEEDS : needs,
    requirement,
  };
}
