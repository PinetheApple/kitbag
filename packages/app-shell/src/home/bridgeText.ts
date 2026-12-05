import { countLabel } from '@kitbag/core-design';
import type { AbsentTool, LibrarySummary } from '@kitbag/core-state';

import { SONG_NOUNS, STEM_SONG_NOUNS, TOOL_NOUNS } from '../nouns.ts';
import { formatBytes } from '../settings/bytes.ts';
import { installLabel, itemCount } from '../settings/toolPageText.ts';
import { joined, toolName } from '../settings/toolsText.ts';
import { TOOL_ID } from './toolRoutes.ts';

export const BRIDGE_NOTICE_TITLE = 'Your tools are now separate tools';
export const INSTALL_ALL_LABEL = 'Install all';
export const CHOOSE_LABEL = 'Choose';

interface KeptData {
  readonly toolId: string;
  readonly noun: string;
  readonly plural: boolean;
}

const KEPT_DATA: readonly KeptData[] = [
  { toolId: TOOL_ID.library, noun: 'songs', plural: true },
  { toolId: TOOL_ID.stems, noun: 'stems', plural: true },
  { toolId: TOOL_ID.tuner, noun: 'tunings', plural: true },
  { toolId: TOOL_ID.practiceHistory, noun: 'practice history', plural: false },
];

function listed(parts: readonly string[]): string {
  const last = parts.at(-1) ?? '';
  return parts.length <= 1
    ? last
    : `${parts.slice(0, -1).join(', ')} and ${last}`;
}

function keptSentence(toolIds: readonly string[]): string | null {
  const kept = KEPT_DATA.filter(({ toolId }) => toolIds.includes(toolId));
  if (kept.length === 0) return null;
  const plural = kept.length > 1 || kept.some((data) => data.plural);
  return `Your ${listed(kept.map(({ noun }) => noun))} ${plural ? 'are' : 'is'} untouched.`;
}

export interface NamedTool {
  readonly toolId: string;
  readonly name: string;
}

export function bridgeNoticeBody(tools: readonly NamedTool[]): string {
  const one = tools.length === 1;
  return [
    `${listed(tools.map(({ name }) => name))} ${one ? 'was' : 'were'} installed from this update, with nothing downloaded.`,
    keptSentence(tools.map(({ toolId }) => toolId)),
    `Manage ${one ? 'it' : 'them'} in Settings, Tools.`,
  ]
    .filter((sentence) => sentence !== null)
    .join(' ');
}

export function bridgeFallbackTitle(tools: number): string {
  return `${countLabel(tools, ...TOOL_NOUNS)} ${tools === 1 ? 'needs' : 'need'} installing`;
}

type LibraryCount = (library: LibrarySummary) => string | null;

function counted(
  count: number,
  nouns: readonly [string, string],
): string | null {
  return count === 0 ? null : countLabel(count, ...nouns);
}

const LIBRARY_COUNTS: Readonly<Record<string, LibraryCount>> = {
  [TOOL_ID.library]: (library) => counted(library.songCount, SONG_NOUNS),
  [TOOL_ID.stems]: (library) => counted(library.stemSongCount, STEM_SONG_NOUNS),
};

function keptCount(
  { tool, data }: AbsentTool,
  library: LibrarySummary | null,
): string | null {
  const fromLibrary = LIBRARY_COUNTS[tool.toolId];
  if (fromLibrary !== undefined && library !== null)
    return fromLibrary(library);
  return data.items === 0
    ? null
    : `${itemCount(data.items)} from ${toolName(tool)}`;
}

export function keptCounts(
  absent: readonly AbsentTool[],
  library: LibrarySummary | null,
): readonly string[] {
  return absent
    .map((tool) => keptCount(tool, library))
    .filter((count) => count !== null);
}

export function bridgeFallbackBody(
  names: readonly string[],
  kept: readonly string[],
): string {
  const everything =
    kept.length === 0
      ? 'Everything you made is kept.'
      : `Everything you made is kept: ${listed(kept)}.`;
  return `This update moved ${listed(names)} out of the app, and installing ${names.length === 1 ? 'it' : 'them'} from the update failed. ${everything}`;
}

export function installAllLabel(sizeBytes: number, tools: number): string {
  return tools === 1
    ? installLabel(sizeBytes)
    : joined(INSTALL_ALL_LABEL, formatBytes(sizeBytes));
}
