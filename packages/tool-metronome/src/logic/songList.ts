import { countLabel, SONG_NOUNS, STEM_SONG_NOUNS } from '@kitbag/core-design';
import {
  entryName,
  installToPlayText,
  isAbsentEntry,
  isPresetEntry,
  type AbsentPlayer,
  type ActiveSet,
  type PlayerKind,
  type SetlistEntry,
  type StemSongs,
} from '@kitbag/core-state';

import { TEMPO_FROM_SONG } from './songSummary.ts';

export interface SongListRow {
  readonly itemId: number;
  readonly presetId: number | null;
  readonly stemSetId: number | null;
  readonly number: string;
  readonly name: string;
  readonly bpm: string | null;
  readonly now: boolean;
  readonly absent: AbsentPlayer | null;
}

export const STEM_SONG_HINT = 'A stem song opens in the stem player.';
const STEM_SONG_SPOKEN = 'stem song';

export function songRowTempo(row: SongListRow): string | null {
  if (row.stemSetId !== null) return null;
  return row.bpm ?? TEMPO_FROM_SONG;
}

const KEPT_NOUNS: Readonly<Record<PlayerKind, readonly [string, string]>> = {
  song: SONG_NOUNS,
  stems: STEM_SONG_NOUNS,
};

export function absentEntriesHint(
  { kind, tool }: AbsentPlayer,
  kept: number,
): string {
  const [one, many] = KEPT_NOUNS[kind];
  return `${tool} is not installed: Previous, Next and the end of a song skip its entries. Tap one to install ${tool}. ${countLabel(kept, one, many)} kept.`;
}

export function songRowSpoken(row: SongListRow): string {
  if (row.absent !== null)
    return `${row.number}. ${row.name}, ${installToPlayText(row.absent.tool)}`;
  const tempo = row.bpm === null ? TEMPO_FROM_SONG : `${row.bpm} BPM`;
  const detail = row.stemSetId === null ? tempo : STEM_SONG_SPOKEN;
  return `${row.number}. ${row.name}, ${detail}`;
}

export function songListHint(set: ActiveSet): string {
  const where =
    set.position === undefined
      ? countLabel(set.count, ...SONG_NOUNS)
      : `song ${String(set.position)} of ${String(set.count)}`;
  return `On stage · ${where} · tap a song to load it`;
}

export function songListRows(
  entries: readonly SetlistEntry[],
  loadedItemId: number | null,
  stems: StemSongs,
  absent: readonly AbsentPlayer[] = [],
): SongListRow[] {
  return entries.map((entry, index) => {
    const preset = isPresetEntry(entry) ? entry.preset : null;
    const bpm = preset?.bpm ?? null;
    return {
      itemId: entry.item.id,
      presetId: preset?.id ?? null,
      stemSetId: isPresetEntry(entry) ? null : entry.stemSetId,
      number: String(index + 1),
      name: entryName(entry, stems),
      bpm: bpm === null ? null : String(Math.round(bpm)),
      now: entry.item.id === loadedItemId,
      absent: absent.find(({ kind }) => isAbsentEntry([kind], entry)) ?? null,
    };
  });
}
