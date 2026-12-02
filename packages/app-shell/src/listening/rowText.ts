import {
  countLabel,
  FACT_SEPARATOR,
  playStateLabel,
  songStatusBadge,
  type BadgeSpec,
} from '@kitbag/core-design';
import {
  bpmFact,
  correctedBpm,
  clockParts,
  formatClockSeconds,
  keyFact,
  UNAVAILABLE_TEXT,
  type AnalysisFailure,
  type LibraryRow,
  type SongBadge,
  type SongFact,
} from '@kitbag/core-state';

export function spokenLength(totalSeconds: number): string {
  const { hours, minutes, seconds } = clockParts(totalSeconds);
  const parts = [
    hours > 0 ? countLabel(hours, 'hour', 'hours') : '',
    hours > 0 || minutes > 0 ? countLabel(minutes, 'minute', 'minutes') : '',
    countLabel(seconds, 'second', 'seconds'),
  ];
  return parts.filter((part) => part !== '').join(' ');
}

export type RowPlace = 'here' | 'moving' | 'unavailable';

const PLACE_BADGES: Readonly<Record<Exclude<RowPlace, 'here'>, BadgeSpec>> = {
  moving: {
    key: 'status',
    label: 'MOVING',
    spoken: 'Files moving, still plays',
    tone: 'warning',
  },
  unavailable: {
    key: 'status',
    label: 'NO CARD',
    spoken: `${UNAVAILABLE_TEXT.status}, can’t play`,
    tone: 'danger',
  },
};

const STATUS_NOTES: Readonly<Partial<Record<SongBadge, string>>> = {
  analyzing: 'analyzing…',
  failed: 'no beat grid',
};

const KEPT_GRID_NOTE = 're-analysis failed';

export const NO_BREAK_SPACE = '\u00A0';
const WORD_GAP = ' ';
const FACT_JOIN = NO_BREAK_SPACE + FACT_SEPARATOR.trimStart();

function unbroken(part: string): string {
  return part.replaceAll(WORD_GAP, NO_BREAK_SPACE);
}

export function rowBadges(
  row: LibraryRow,
  status: SongBadge,
  place: RowPlace = 'here',
): BadgeSpec[] {
  if (place !== 'here') return [PLACE_BADGES[place]];
  return row.kind === 'song' ? [songStatusBadge(status)] : [];
}

function stemsHere(row: LibraryRow, place: RowPlace): boolean {
  return row.kind === 'stems' && place === 'here';
}

export function showsGridIcon(row: LibraryRow, place: RowPlace): boolean {
  return stemsHere(row, place) && row.hasGrid;
}

function spokenStatus(
  row: LibraryRow,
  status: SongBadge,
  place: RowPlace,
): string[] {
  if (!stemsHere(row, place))
    return rowBadges(row, status, place).map((badge) => badge.spoken);
  return [
    songStatusBadge(showsGridIcon(row, place) ? 'grid' : 'noGrid').spoken,
  ];
}

function rowFacts(row: LibraryRow): SongFact[] {
  const facts = [
    bpmFact(
      row.kind === 'song'
        ? correctedBpm(row.bpm, row.tempoCorrection)
        : row.bpm,
    ),
    row.kind === 'stems' ? keyFact(row.key, row.scale, null) : null,
  ];
  return facts.filter((fact) => fact !== null);
}

export function rowSubtitle(
  row: LibraryRow,
  status: SongBadge,
  failure: AnalysisFailure | null,
): string {
  const note = row.kind === 'song' ? STATUS_NOTES[status] : undefined;
  const facts =
    note === undefined ? rowFacts(row).map((fact) => fact.text) : [note];
  const parts = [
    ...(row.durationSec > 0 ? [formatClockSeconds(row.durationSec)] : []),
    ...facts,
    ...(failure?.keptGrid === true ? [KEPT_GRID_NOTE] : []),
  ];
  return parts.map(unbroken).join(FACT_JOIN);
}

export function playStateSubtitle(
  playing: boolean,
  parts: readonly string[],
): string {
  return [playStateLabel(playing), ...parts]
    .filter((part) => part !== '')
    .join(FACT_SEPARATOR);
}

export function nowPlayingSubtitle(
  row: LibraryRow,
  subtitle: string,
  playing: boolean,
): string {
  if (row.kind !== 'stems') return subtitle;
  return playStateSubtitle(playing, [subtitle]);
}

export function spokenRow(
  row: LibraryRow,
  status: SongBadge,
  failureStatus: string | null,
  place: RowPlace = 'here',
): string {
  const parts: string[] = [row.title];
  if (row.artist !== null && row.artist !== '') parts.push(row.artist);
  if (row.durationSec > 0) parts.push(spokenLength(row.durationSec));
  if (row.kind === 'stems' || STATUS_NOTES[status] === undefined)
    parts.push(...rowFacts(row).map((fact) => fact.spoken));
  parts.push(...spokenStatus(row, status, place));
  if (failureStatus !== null) parts.push(failureStatus);
  return parts.join(', ');
}
