import {
  countLabel,
  type FeedbackTone,
  type IconName,
  REMOVE_LABEL,
} from '@kitbag/core-design';
import { KB_TOOL_INSTALL_STAGE } from '@kitbag/core-native';
import {
  INSTALL_FAILURE,
  listedNames,
  type PlayerKind,
  type ToolDataUsage,
  type ToolJob,
} from '@kitbag/core-state';

import { formatBytes, formatBytesOf } from './bytes.ts';
import { PERCENT } from './dataFolderText.ts';
import {
  INSTALLED_CARD,
  NEED_STATE,
  type NeedRow,
  type PageCard,
} from './toolPageModel.ts';
import { joined, NOT_INSTALLED } from './toolsText.ts';

export const INSTALLED_BADGE = 'Installed';
export const DATA_KEPT_BADGE = 'Data kept';
export const ON_THIS_PHONE_LABEL = 'On this phone';
export const DETAILS_LABEL = 'Details';
export const KEPT_LABEL = 'Kept from before';
export const ON_LABEL = 'On';
export const TOOL_SIZE_LABEL = 'Tool';
export const DATA_LABEL = 'Its data';
export const VERSION_LABEL = 'Version';
export const DOWNLOAD_SIZE_LABEL = 'Download size';
export const BUILT_FOR_LABEL = 'Built for';
export const SOURCE_LABEL = 'Source';
export const SIGNED_BY_LABEL = 'Signed by';
export const SOURCE_VALUE = 'Kitbag releases on GitHub';
export const SIGNED_BY_VALUE = 'Kitbag';
export const NO_DATA_YET = 'None yet';
export const KEPT_BRINGS_BACK = 'Installing brings them back.';
export const SIZE_ON_PHONE_LABEL = 'Size on phone';
export const PERMISSIONS_LABEL = 'Permissions';
export const NO_PERMISSIONS = 'None';
export const NO_PERMISSIONS_DETAIL = 'Uses no permissions';
export const PERMISSION_ASKED = 'Asked the first time you use it';
export const MICROPHONE = 'Microphone';
export const CAMERA = 'Camera';
export const NOTIFICATION_ACCESS = 'Notification access';
export const ADDS_LABEL = 'Adds';
export const ADDS_TO_METRONOME = 'Adds to Metronome';
export const METRONOME_ENTRY = 'An entry under More in Metronome';
export const METRONOME_ENTRY_DETAIL = 'No Home tile of its own';
export const HOME_TILE_ENTRY = 'A Home tile';
export const HOME_TILE_ENTRY_DETAIL = 'Placed after your other tiles';
export const NEEDS_LABEL = 'Needs';
export const NOT_ON_THIS_PHONE = 'Not on this phone';
export const INSTALLED_WITH_IT = 'installed with it';
export const NOT_AVAILABLE = 'Not available';

export const INSTALL = 'Install';
export const DOWNLOADING = 'Downloading';
export const CHECKING = 'Checking the signature';
export const THEN_INSTALLING = 'Then installing';
export const INSTALLING = 'Installing';
export const OPEN_NOW = 'Open now';
export const REMOVE_AND_DELETE = 'Remove and delete';
export const REMOVE_ANYWAY = 'Remove anyway';
export const WARNING_LABEL = 'Warning';
export const ALSO_DELETE_DATA = 'Also delete its data';

const PAIR = 2;

export function itemCount(items: number): string {
  return countLabel(items, 'item', 'items');
}

export function itemsKept(items: number): string {
  return `${itemCount(items)} kept`;
}

export function usedBeforeSubtitle(
  sizeBytes: number,
  data: ToolDataUsage,
): string {
  const size = formatBytes(sizeBytes);
  return data.items === 0 ? size : joined(size, itemsKept(data.items));
}

export function needsInstallingTitle(name: string): string {
  return `${name} needs installing`;
}

export function keptBody(name: string, items: number): string {
  const one = items === 1;
  return `Your ${itemCount(items)} ${one ? 'is' : 'are'} kept. Install ${name} to open ${one ? 'it' : 'them'} again.`;
}

type KeptSongsSentence = (songs: string, name: string) => string;

const KEPT_SONGS_BODY: Readonly<
  Record<PlayerKind, readonly [one: KeptSongsSentence, many: KeptSongsSentence]>
> = {
  song: [
    (songs, name) =>
      `Your ${songs} song, its beat grid and setlist places are kept. Install ${name} to open it again.`,
    (songs, name) =>
      `Your ${songs} songs, their beat grids and setlist places are kept. Install ${name} to open them again.`,
  ],
  stems: [
    (songs, name) =>
      `Your ${songs} stem song and its setlist places are kept. Install ${name} to open it again.`,
    (songs, name) =>
      `Your ${songs} stem songs and their setlist places are kept. Install ${name} to open them again.`,
  ],
};

export function keptSongsBody(
  name: string,
  kind: PlayerKind,
  songs: number,
): string {
  const [one, many] = KEPT_SONGS_BODY[kind];
  return (songs === 1 ? one : many)(String(songs), name);
}

export interface KeptSongs {
  readonly kind: PlayerKind;
  readonly count: number;
}

export function keptCardBody(
  name: string,
  items: number,
  songs: KeptSongs | null,
): string {
  return songs === null || songs.count === 0
    ? keptBody(name, items)
    : keptSongsBody(name, songs.kind, songs.count);
}

export function dataValue(data: ToolDataUsage): string {
  return data.items === 0
    ? NO_DATA_YET
    : joined(formatBytes(data.bytes), itemCount(data.items));
}

export function builtForValue(hostVersionName: string): string {
  return `This Kitbag (${hostVersionName})`;
}

function installVerb(tools: number): string {
  if (tools === 1) return INSTALL;
  return tools === PAIR ? 'Install both' : `Install all ${String(tools)}`;
}

export function installLabel(sizeBytes: number, tools = 1): string {
  return joined(installVerb(tools), formatBytes(sizeBytes));
}

export function reinstallLabel(sizeBytes: number): string {
  return joined('Reinstall', formatBytes(sizeBytes));
}

export function progressPercent(job: ToolJob): number | null {
  return job.totalBytes > 0
    ? (job.receivedBytes / job.totalBytes) * PERCENT
    : null;
}

function runningDetail(job: ToolJob): string {
  if (job.stage === KB_TOOL_INSTALL_STAGE.checking) return CHECKING;
  if (job.stage === KB_TOOL_INSTALL_STAGE.installing) return INSTALLING;
  if (job.totalBytes <= 0) return DOWNLOADING;
  return joined(DOWNLOADING, formatBytesOf(job.receivedBytes, job.totalBytes));
}

export function needDetail(need: NeedRow): string {
  switch (need.state) {
    case NEED_STATE.missing:
      return joined(
        NOT_ON_THIS_PHONE,
        INSTALLED_WITH_IT,
        formatBytes(need.sizeBytes),
      );
    case NEED_STATE.onPhone:
      return ON_THIS_PHONE_LABEL;
    case NEED_STATE.unavailable:
      return NOT_AVAILABLE;
    case NEED_STATE.running:
      return runningDetail(need.job);
  }
}

export function needTone(need: NeedRow): FeedbackTone | undefined {
  return need.state === NEED_STATE.unavailable ? 'warning' : undefined;
}

export function downloadingLabel(
  requirement: Pick<NeedRow, 'name'> | null,
  job: ToolJob | undefined,
): string {
  if (requirement === null || job === undefined) return DOWNLOADING;
  const named = `${DOWNLOADING} ${requirement.name}`;
  const percent = progressPercent(job);
  return percent === null
    ? named
    : joined(named, `${String(Math.round(percent))}%`);
}

function tileClause(tiled: readonly string[]): string | null {
  if (tiled.length === 0) return null;
  return tiled.length === 1
    ? `${listedNames(tiled)} gets its own Home tile.`
    : `${listedNames(tiled)} each get their own Home tile.`;
}

function removingWhich(names: readonly string[]): string {
  if (names.length === 1) return listedNames(names);
  return names.length === PAIR ? 'either' : 'any of them';
}

export function installWithHint(
  name: string,
  missing: readonly NeedRow[],
): string {
  const tiled = missing.filter((need) => need.hasTile).map((need) => need.name);
  const removing = `Removing ${removingWhich(missing.map((need) => need.name))} later also asks about ${name}.`;
  const tiles = tileClause(tiled);
  return tiles === null ? removing : `${tiles} ${removing}`;
}

export function unavailableHint(
  name: string,
  unavailable: readonly string[],
): string {
  const verb = unavailable.length === 1 ? 'isn’t' : 'aren’t';
  return `${name} needs ${listedNames(unavailable)}, which ${verb} available for this Kitbag.`;
}

export interface CardText {
  readonly tone: FeedbackTone;
  readonly icon: IconName;
  readonly title: string;
  readonly body: string;
}

const NOTHING_INSTALLED = 'Nothing was installed.';

function droppedBody(job: ToolJob | undefined): string {
  if (job === undefined || job.totalBytes <= 0)
    return `The connection dropped. ${NOTHING_INSTALLED}`;
  return `The connection dropped at ${formatBytesOf(job.receivedBytes, job.totalBytes)}. ${NOTHING_INSTALLED}`;
}

function installedBody(name: string, onHome: boolean): string {
  return onHome
    ? `${name} is on Home, after your other tiles. Move it with Edit on Home.`
    : `${name} is installed.`;
}

export function cardText(
  card: PageCard,
  name: string,
  job: ToolJob | undefined,
  onHome: boolean,
): CardText {
  switch (card) {
    case INSTALLED_CARD:
      return {
        tone: 'success',
        icon: 'success',
        title: INSTALLED_BADGE,
        body: installedBody(name, onHome),
      };
    case INSTALL_FAILURE.check:
      return {
        tone: 'danger',
        icon: 'certificateChanged',
        title: 'Not installed: the check failed',
        body: `The file was not signed by Kitbag, or it changed on the way. Kitbag deleted it. ${NOTHING_INSTALLED}`,
      };
    case INSTALL_FAILURE.download:
      return {
        tone: 'danger',
        icon: 'error',
        title: 'Download stopped',
        body: droppedBody(job),
      };
    case INSTALL_FAILURE.noSpace:
      return {
        tone: 'warning',
        icon: 'storage',
        title: 'Not enough space',
        body: `${name} needs ${formatBytes(job?.neededBytes ?? 0)} to install. This phone has ${formatBytes(job?.freeBytes ?? 0)} free. Free up space on the phone, then try again.`,
      };
    case INSTALL_FAILURE.offline:
      return {
        tone: 'warning',
        icon: 'wifiOff',
        title: 'No connection',
        body: 'Installed tools work as usual. Connect to install this one.',
      };
    case INSTALL_FAILURE.generic:
      return {
        tone: 'danger',
        icon: 'error',
        title: NOT_INSTALLED,
        body: `Kitbag could not install this tool. ${NOTHING_INSTALLED}`,
      };
  }
}

export function removeTitle(name: string): string {
  return `Remove ${name}?`;
}

export function removeBody(
  items: number,
  deleting: boolean,
  hasTile: boolean,
): string {
  const one = items === 1;
  const deletesData = deleting && items > 0;
  const parts = [
    'It is removed from this phone',
    ...(hasTile ? ['its tile leaves Home'] : []),
    ...(deletesData
      ? [`its ${itemCount(items)} ${one ? 'is' : 'are'} deleted`]
      : []),
  ];
  const removed = `${listedNames(parts)}.`;
  if (items === 0 || deleting) return removed;
  return `${removed} Your ${itemCount(items)} ${one ? 'stays' : 'stay'}, so installing it again brings ${one ? 'it' : 'them'} back.`;
}

export function dependentsWarning(
  name: string,
  dependents: readonly string[],
): string {
  const one = dependents.length === 1;
  return `${listedNames(dependents)} ${one ? 'needs' : 'need'} ${name}. ${one ? 'It' : 'They'} won’t open until ${name} is back.`;
}

export function removeLabel(deletingData: boolean, needed: boolean): string {
  if (deletingData) return REMOVE_AND_DELETE;
  return needed ? REMOVE_ANYWAY : REMOVE_LABEL;
}

export function deleteDataTitle(name: string): string {
  return `Delete ${name}'s data?`;
}

export function deleteDataBody(data: ToolDataUsage): string {
  const verb = data.items === 1 ? 'is' : 'are';
  return `Its ${itemCount(data.items)} (${formatBytes(data.bytes)}) ${verb} removed from this phone. This cannot be undone.`;
}

export function couldNotRemove(name: string): string {
  return `Could not remove ${name}.`;
}

export function couldNotInstall(name: string): string {
  return `Could not install ${name}.`;
}

export const COULD_NOT_DELETE_DATA = 'Could not delete its data.';

export const DELETED_FOREVER = 'Deleted items cannot be recovered.';
