import { countLabel } from '@kitbag/core-design';

import { TOOL_NOUNS } from '../nouns.ts';
import { formatBytes } from '../settings/bytes.ts';
import { installLabel, itemCount } from '../settings/toolPageText.ts';
import { joined } from '../settings/toolsText.ts';
import { TOOL_ID } from './toolRoutes.ts';

export const BRIDGE_NOTICE_TITLE = 'Your tools are now separate tools';
export const INSTALL_ALL_LABEL = 'Install all';
export const CHOOSE_LABEL = 'Choose';

interface KeptData {
  readonly toolId: string;
  readonly noun: string;
  readonly many: boolean;
}

const KEPT_DATA: readonly KeptData[] = [
  { toolId: TOOL_ID.library, noun: 'songs', many: true },
  { toolId: TOOL_ID.stems, noun: 'stems', many: true },
  { toolId: TOOL_ID.tuner, noun: 'tunings', many: true },
  { toolId: TOOL_ID.practiceHistory, noun: 'practice history', many: false },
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
  const many = kept.length > 1 || kept.some((data) => data.many);
  return `Your ${listed(kept.map(({ noun }) => noun))} ${many ? 'are' : 'is'} untouched.`;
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

export function bridgeFallbackBody(
  names: readonly string[],
  items: number,
): string {
  const kept =
    items === 0
      ? 'Everything you made is kept.'
      : `Everything you made is kept: ${itemCount(items)}.`;
  return `This update moved ${listed(names)} out of the app, and installing ${names.length === 1 ? 'it' : 'them'} from the update failed. ${kept}`;
}

export function installAllLabel(sizeBytes: number, tools: number): string {
  return tools === 1
    ? installLabel(sizeBytes)
    : joined(INSTALL_ALL_LABEL, formatBytes(sizeBytes));
}
