import {
  countLabel,
  type FeedbackTone,
  type IconName,
} from '@kitbag/core-design';
import {
  INSTALL_FAILURE,
  type ToolDataUsage,
  type ToolJob,
} from '@kitbag/core-state';

import { formatBytes, formatBytesOf } from './bytes.ts';
import { PERCENT } from './dataFolderText.ts';
import { INSTALLED_CARD, type PageCard } from './toolPageModel.ts';
import { joined, NOT_INSTALLED } from './toolsText.ts';

export const INSTALLED_BADGE = 'Installed';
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
export const DELETE_DATA = 'Delete';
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

export const DOWNLOADING = 'Downloading';
export const CHECKING = 'Checking the signature';
export const THEN_INSTALLING = 'Then installing';
export const INSTALLING = 'Installing';
export const TRY_AGAIN = 'Try again';
export const OPEN_NOW = 'Open now';
export const DONE = 'Done';
export const REMOVE = 'Remove';
export const REMOVE_AND_DELETE = 'Remove and delete';
export const ALSO_DELETE_DATA = 'Also delete its data';

export function itemCount(items: number): string {
  return countLabel(items, 'item', 'items');
}

export function dataValue(data: ToolDataUsage): string {
  return data.items === 0
    ? NO_DATA_YET
    : joined(formatBytes(data.bytes), itemCount(data.items));
}

export function builtForValue(hostVersionName: string): string {
  return `This Kitbag (${hostVersionName})`;
}

export function installLabel(sizeBytes: number): string {
  return joined('Install', formatBytes(sizeBytes));
}

export function reinstallLabel(sizeBytes: number): string {
  return joined('Reinstall', formatBytes(sizeBytes));
}

export function progressPercent(job: ToolJob): number | null {
  return job.totalBytes > 0
    ? (job.receivedBytes / job.totalBytes) * PERCENT
    : null;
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

const PAIR = 2;

function clauses(parts: readonly string[]): string {
  if (parts.length <= PAIR) return parts.join(' and ');
  return `${parts.slice(0, -1).join(', ')}, and ${parts.at(-1) ?? ''}`;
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
  const removed = `${clauses(parts)}.`;
  if (items === 0 || deleting) return removed;
  return `${removed} Your ${itemCount(items)} ${one ? 'stays' : 'stay'}, so installing it again brings ${one ? 'it' : 'them'} back.`;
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
