import {
  countLabel,
  type FeedbackTone,
  type IconName,
} from '@kitbag/core-design';
import {
  formatName,
  joinedFormatNames,
  PICKER_FAILED_TEXT,
  replaceKeepsText,
  unsupportedImportText,
  type AnalysisFailure,
  type BundleRefusal,
  type FailureKind,
  type LibraryNotice,
  type ReplaceMatch,
} from '@kitbag/core-state';

export interface NoticeText {
  readonly status: string;
  readonly text: string;
}

function refusalText(name: string, refusal: BundleRefusal): NoticeText {
  const song = `“${name}”`;
  switch (refusal.reason) {
    case 'notABundle':
      return {
        status: 'Not a StemDeck song',
        text: `${song} is not a StemDeck song bundle, so nothing was added. Export the song from StemDeck and import that .zip or its folder.`,
      };
    case 'version':
      return {
        status: 'Unsupported bundle version',
        text: `${song} is StemDeck bundle version ${String(refusal.version)}; this Kitbag reads version ${String(refusal.supportedVersion)}, so nothing was added.`,
      };
    case 'tooManyStems':
      return {
        status: 'Too many stems',
        text: `${song} has ${String(refusal.stemCount)} stems; Kitbag plays up to ${String(refusal.maxStems)}. Nothing was added. Export it from StemDeck with fewer stems.`,
      };
    case 'noSpace':
      return {
        status: 'Not enough space',
        text: `There is not enough free space on this phone for ${song}, so nothing was added. Free some space, then try again.`,
      };
    case 'unreadable':
      return {
        status: 'Song bundle unreadable',
        text: `${song} could not be read; it may be damaged or incomplete. Nothing was added. Export it from StemDeck again.`,
      };
    case 'stemFormat':
      return {
        status: 'Unsupported stem format',
        text: `${song} has ${formatName(refusal.stemFormat)} stems; StemDeck song bundles carry ${formatName(refusal.supportedStemFormat)} stems, so nothing was added. Export it from StemDeck again.`,
      };
  }
}

function formatRefusedText(
  name: string,
  format: string,
  supported: readonly string[],
): NoticeText {
  return {
    status: 'Unsupported format',
    text: unsupportedImportText(name, format, supported),
  };
}

function importsFailedText(names: readonly string[]): NoticeText {
  const listed = names.map((name) => `“${name}”`).join(', ');
  return {
    status: 'Import failed',
    text: `${countLabel(names.length, 'file', 'files')} could not be added to your library: ${listed}. Import each one on its own to see why.`,
  };
}

export function noticeText(notice: LibraryNotice): NoticeText {
  switch (notice.kind) {
    case 'bundleRefused':
      return refusalText(notice.name, notice.refusal);
    case 'formatRefused':
      return formatRefusedText(notice.name, notice.format, notice.supported);
    case 'openFailed':
      return {
        status: 'Could not open file',
        text: `“${notice.name}” could not be opened, so nothing was added. Check the file opens in another app, then try again.`,
      };
    case 'copyFailed':
      return {
        status: 'Import failed',
        text: `“${notice.name}” could not be copied into your library. Check the file opens in another app, then try again.`,
      };
    case 'addFailed':
      return {
        status: 'Import failed',
        text: `“${notice.name}” was copied but could not be added to your library. Try again.`,
      };
    case 'importsFailed':
      return importsFailedText(notice.names);
    case 'pickerFailed':
      return {
        status: 'Picker unavailable',
        text: PICKER_FAILED_TEXT,
      };
    case 'deleteFailed':
      return {
        status: 'Delete failed',
        text: `“${notice.name}” could not be deleted. Try again.`,
      };
    case 'renameFailed':
      return {
        status: 'Rename failed',
        text: `“${notice.name}” could not be renamed. Try again.`,
      };
    case 'stemSongAdded':
      return {
        status: 'Added to Stem songs',
        text: `“${notice.name}” is a StemDeck song bundle, so it was added to Stem songs.`,
      };
  }
}

export interface NoticeLook {
  readonly tone: FeedbackTone;
  readonly icon: IconName;
}

export function noticeLook(notice: LibraryNotice): NoticeLook {
  if (notice.kind === 'stemSongAdded')
    return { tone: 'success', icon: 'check' };
  if (notice.kind === 'bundleRefused' || notice.kind === 'formatRefused')
    return { tone: 'warning', icon: 'warning' };
  return { tone: 'danger', icon: 'warning' };
}

export interface FailureText {
  readonly status: string;
  readonly text: string;
}

export const UNAVAILABLE_TEXT: FailureText = {
  status: 'SD card not found',
  text: 'This song is on the SD card, so it can’t play until the card is back.',
};

const FAILURES: Readonly<
  Record<Exclude<FailureKind, 'unsupported'>, FailureText>
> = {
  unavailable: UNAVAILABLE_TEXT,
  missingFile: {
    status: 'Missing file',
    text: 'The audio file is no longer on this phone, so it cannot be analyzed. Delete the song from its menu, or import the file again.',
  },
  damaged: {
    status: 'File may be damaged',
    text: 'This file could not be read in full and may be damaged or incomplete, so there is no beat grid to lock to.',
  },
  interrupted: {
    status: 'Analysis interrupted',
    text: 'Analysis stopped before it finished, so there is no beat grid to lock to.',
  },
  other: {
    status: 'Analysis failed',
    text: 'This file could not be analyzed, so there is no beat grid to lock to.',
  },
};

const KEPT_GRID = 'Re-analysis failed; the previous beat grid is kept.';

const NOT_REANALYZABLE: ReadonlySet<FailureKind> = new Set([
  'unsupported',
  'missingFile',
  'unavailable',
]);

export function canReanalyze(failure: AnalysisFailure | null): boolean {
  return failure === null || !NOT_REANALYZABLE.has(failure.kind);
}

export function unsupportedFormatText(
  format: string,
  supported: readonly string[],
): string {
  return `${formatName(format)} isn’t supported. Kitbag plays ${joinedFormatNames(supported)}.`;
}

function baseFailureText(failure: AnalysisFailure): FailureText {
  if (failure.kind !== 'unsupported') return FAILURES[failure.kind];
  return {
    status: `${formatName(failure.format)} not supported`,
    text: unsupportedFormatText(failure.format, failure.supported),
  };
}

export function failureText(failure: AnalysisFailure): FailureText {
  const base = baseFailureText(failure);
  if (!failure.keptGrid || !canReanalyze(failure)) return base;
  return { ...base, text: KEPT_GRID };
}

export function copyingText(names: readonly string[]): string {
  const [only] = names;
  if (names.length === 1 && only !== undefined)
    return `Copying “${only}” into your library…`;
  return `Copying ${countLabel(names.length, 'file', 'files')} into your library…`;
}

export function replaceText(
  name: string,
  title: string,
  match: ReplaceMatch,
): string {
  const same =
    match === 'job'
      ? `“${name}” is the same StemDeck song as “${title}” in your library.`
      : `“${name}” looks like “${title}” in your library, separated again in StemDeck. Keep both to add it as a second song.`;
  return `${same} ${replaceKeepsText(match, 1)}`;
}
