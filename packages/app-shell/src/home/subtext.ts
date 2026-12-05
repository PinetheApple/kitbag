import type { PracticeSessionListing } from '@kitbag/core-db';
import { countLabel } from '@kitbag/core-design';
import {
  DOWNLOAD_OFFER,
  formatClockSeconds,
  groupSessions,
  HISTORY_GROUPING,
  isFinished,
  type DownloadOffer,
  type LibrarySummary,
  type ToolDataUsage,
  type ToolJob,
} from '@kitbag/core-state';

import { daysAgoText, weekdayDate } from '../dates.ts';
import { SEPARATOR } from '../settings/separator.ts';
import { formatBytesOf } from '../settings/bytes.ts';
import { INSTALLING, itemsKept } from '../settings/toolPageText.ts';
import { joined, toDownload, toolName } from '../settings/toolsText.ts';

import { SONG_NOUNS, STEM_SONG_NOUNS, TOOL_NOUNS } from '../nouns.ts';

export const UPCOMING_SUBTEXT = 'Coming soon';
export const INSTALL_TO_OPEN = 'Install to open';
export const WAITING_TO_INSTALL = 'Waiting to install';
export const MORE_TOOLS_TITLE = 'More tools';
export const MORE_TOOLS_HINT = 'To make one a Home tile, tap Edit on Home.';
export const DOWNLOADS_SOURCE_HINT =
  'Downloads come from Kitbag releases on GitHub.';
export const DOWNLOADS_OFF_SUBTEXT = 'Downloads are off. See them in Settings.';
const NAMED_DOWNLOADS = 2;
export const LIBRARY_UNAVAILABLE_SUBTEXT = 'Library unavailable';

export interface MetronomeSummary {
  readonly bpm: number;
  readonly beatsPerBar: number;
  readonly denominator: number;
  readonly running: boolean;
  readonly ramp: {
    readonly enabled: boolean;
    readonly startBpm: number;
    readonly targetBpm: number;
  };
}

// Store intent, not engine truth: with a ramp on, the stored BPM is not what
// is sounding, so the ramp's range is shown instead of one number.
function tempo({ bpm, ramp }: MetronomeSummary): string {
  if (ramp.enabled) {
    return `Ramp ${String(ramp.startBpm)}→${String(ramp.targetBpm)} BPM`;
  }
  return `${String(bpm)} BPM`;
}

export function metronomeTileSubtext(summary: MetronomeSummary): string {
  return `${tempo(summary)} ${summary.running ? 'playing' : 'ready'}`;
}

export function metronomeResumeSubtitle(summary: MetronomeSummary): string {
  const parts = [
    tempo(summary),
    `${String(summary.beatsPerBar)}/${String(summary.denominator)}`,
  ];
  if (summary.running) parts.push('playing');
  return parts.join(' · ');
}

export function songsTileSubtext(summary: LibrarySummary): string {
  return `${countLabel(summary.songCount, ...SONG_NOUNS)} · ${String(summary.analyzedCount)} analyzed`;
}

function listed(offer: DownloadOffer | null) {
  return offer?.kind === DOWNLOAD_OFFER.list ? offer.tools : [];
}

export function downloadsOffTitle(count: number): string {
  return toDownload(countLabel(count, ...TOOL_NOUNS));
}

function firstNames(tools: DownloadOffer['tools']): string {
  const names = tools.slice(0, NAMED_DOWNLOADS).map(toolName);
  return tools.length > NAMED_DOWNLOADS
    ? `${names.join(', ')} and more`
    : names.join(' and ');
}

export function moreToolsSubtext(
  hidden: number,
  offer: DownloadOffer | null,
): string | null {
  const tools = listed(offer);
  const shown = countLabel(hidden, ...TOOL_NOUNS);
  if (hidden > 0 && tools.length > 0)
    return joined(shown, toDownload(String(tools.length)));
  if (hidden > 0) return shown;
  if (tools.length > 0)
    return joined(downloadsOffTitle(tools.length), firstNames(tools));
  return null;
}

export function moreToolsHint(
  hidden: number,
  offer: DownloadOffer | null,
): string | null {
  const hints = [
    hidden > 0 ? MORE_TOOLS_HINT : null,
    listed(offer).length > 0 ? DOWNLOADS_SOURCE_HINT : null,
  ].filter((hint) => hint !== null);
  return hints.length === 0 ? null : hints.join(' ');
}

export function stemsTileSubtext(summary: LibrarySummary): string {
  return countLabel(summary.stemSongCount, ...STEM_SONG_NOUNS);
}

export const NO_PRACTICE_SUBTEXT = 'No sessions yet';

export function practiceTileSubtext(
  sessions: readonly PracticeSessionListing[],
  now: Date,
): string {
  const [latest] = groupSessions(sessions, HISTORY_GROUPING.day);
  if (latest === undefined) return NO_PRACTICE_SUBTEXT;
  const day = daysAgoText(latest.start, now) ?? weekdayDate(latest.start);
  return `${day} ${SEPARATOR} ${formatClockSeconds(latest.totalSeconds)}`;
}

export function installToOpenSubtext(kept: ToolDataUsage): string {
  return kept.items === 0
    ? INSTALL_TO_OPEN
    : joined(INSTALL_TO_OPEN, itemsKept(kept.items));
}

export interface QueueView {
  readonly active: string | null;
  readonly waiting: readonly string[];
  readonly job: ToolJob | undefined;
}

export function activeJob(
  jobs: Readonly<Record<string, ToolJob>>,
  active: string | null,
): ToolJob | undefined {
  const job = active === null ? undefined : jobs[active];
  return job === undefined || isFinished(job) ? undefined : job;
}

function installingSubtext(job: ToolJob | undefined): string {
  if (job === undefined || job.totalBytes <= 0) return INSTALLING;
  return joined(INSTALLING, formatBytesOf(job.receivedBytes, job.totalBytes));
}

export function queuedInstallSubtext(
  toolId: string,
  { active, waiting, job }: QueueView,
): string | undefined {
  if (toolId === active) return installingSubtext(job);
  return waiting.includes(toolId) ? WAITING_TO_INSTALL : undefined;
}
