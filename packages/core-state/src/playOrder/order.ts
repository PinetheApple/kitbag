import {
  queuedSongOf,
  sameQueuedSong,
  type PlayQueueEntry,
  type QueuedSong,
} from '@kitbag/core-db';

import { adjacentEntry, SONG_STEP } from '../library/setlistPosition.ts';
import {
  isPresetEntry,
  type PresetSetlistEntry,
  type SetlistEntry,
} from '../library/snapshot.ts';
import type { LibraryState } from '../library/store.ts';
import {
  firstPlayable,
  isAbsentEntry,
  isAbsentSong,
  NO_ABSENT_KINDS,
  songOfEntry,
} from './absent.ts';

export const UP_NEXT_SOURCE = { queue: 'queue', setlist: 'setlist' } as const;

export type UpNext =
  | { readonly source: typeof UP_NEXT_SOURCE.queue; readonly song: QueuedSong }
  | {
      readonly source: typeof UP_NEXT_SOURCE.setlist;
      readonly entry: SetlistEntry;
    };

export interface OnStage {
  readonly setlistId: number | null;
  readonly entries: readonly SetlistEntry[];
  readonly skipped: readonly number[];
}

const NO_STAGE: OnStage = { setlistId: null, entries: [], skipped: [] };

export interface SetlistCursor {
  readonly setlistId: number;
  readonly itemId: number;
  readonly index: number;
}

export interface PlayOrder {
  readonly queue: readonly PlayQueueEntry[];
  readonly stage: OnStage;
  readonly cursor: SetlistCursor | null;
  readonly round?: RepeatRound;
  readonly absent?: readonly PlayerKind[];
}

export interface RepeatRound {
  readonly all: boolean;
  readonly played: readonly QueuedSong[];
  readonly restarted: boolean;
}

export interface Wrap {
  readonly songs: readonly QueuedSong[];
  readonly restartsSetlist: boolean;
}

export interface Upcoming {
  readonly pending: readonly QueuedSong[];
  readonly setlist: readonly SetlistEntry[];
}

export type PlayerKind = QueuedSong['kind'];

export const ADVANCE = {
  stems: 'stems',
  song: 'song',
  open: 'open',
  end: 'end',
} as const;

export type Advance =
  | {
      readonly kind: typeof ADVANCE.stems;
      readonly stemSetId: number;
      readonly setlistItemId: number | null;
    }
  | { readonly kind: typeof ADVANCE.song; readonly songId: number }
  | { readonly kind: typeof ADVANCE.open; readonly entry: PresetSetlistEntry }
  | { readonly kind: typeof ADVANCE.end };

export function cursorAt(stage: OnStage, itemId: number): SetlistCursor | null {
  const index = stage.entries.findIndex((entry) => entry.item.id === itemId);
  if (stage.setlistId === null || index < 0) return null;
  return { setlistId: stage.setlistId, itemId, index };
}

export function onStageOf(
  state: Pick<LibraryState, 'setlists' | 'entries' | 'session'>,
): OnStage {
  const { session } = state;
  if (session === null) return NO_STAGE;
  const { setlistId, skipped } = session;
  if (!state.setlists.some((summary) => summary.setlist.id === setlistId))
    return NO_STAGE;
  return { setlistId, entries: state.entries[setlistId] ?? [], skipped };
}

export function cursorOf(
  stage: OnStage,
  loaded: LibraryState['loaded'],
): SetlistCursor | null {
  if (loaded?.itemId == null || loaded.setlistId !== stage.setlistId)
    return null;
  const { setlistId, itemId, index } = loaded;
  if (setlistId === null) return null;
  return index === undefined
    ? cursorAt(stage, itemId)
    : { setlistId, itemId, index };
}

export function entriesAfter(
  stage: OnStage,
  cursor: SetlistCursor | null,
): readonly SetlistEntry[] {
  const next = nextSetlistEntry(stage, cursor);
  if (next === undefined) return [];
  return stage.entries
    .slice(stage.entries.indexOf(next))
    .filter((entry) => !isSkipped(stage, entry));
}

function isSkipped({ skipped }: OnStage, entry: SetlistEntry): boolean {
  return skipped.includes(entry.item.id);
}

function nextSetlistEntry(
  stage: OnStage,
  cursor: SetlistCursor | null,
  absent = NO_ABSENT_KINDS,
): SetlistEntry | undefined {
  const { setlistId, entries } = stage;
  const after =
    setlistId === null || cursor?.setlistId !== setlistId
      ? entries[0]
      : adjacentEntry(entries, cursor, SONG_STEP.next);
  if (after === undefined) return undefined;
  return entries
    .slice(entries.indexOf(after))
    .find((entry) => !isSkipped(stage, entry) && !isAbsentEntry(absent, entry));
}

export function setlistWraps(
  stage: OnStage,
  absent = NO_ABSENT_KINDS,
): boolean {
  const last = stage.entries
    .filter(
      (entry) => !isSkipped(stage, entry) && !isAbsentEntry(absent, entry),
    )
    .at(-1);
  return stage.setlistId !== null && last !== undefined && !isPresetEntry(last);
}

function cursorAfterRestart({
  cursor,
  round,
}: PlayOrder): SetlistCursor | null {
  return round?.restarted === true ? null : cursor;
}

function setlistUpNext(
  stage: OnStage,
  cursor: SetlistCursor | null,
  absent: readonly PlayerKind[],
): UpNext | undefined {
  const entry = nextSetlistEntry(stage, cursor, absent);
  return entry === undefined
    ? undefined
    : { source: UP_NEXT_SOURCE.setlist, entry };
}

const absentOf = (order: PlayOrder) => order.absent ?? NO_ABSENT_KINDS;

function aheadOf(order: PlayOrder): UpNext | undefined {
  const absent = absentOf(order);
  const song = firstPlayable(order.queue.map(queuedSongOf), absent);
  if (song !== undefined) return { source: UP_NEXT_SOURCE.queue, song };
  return setlistUpNext(order.stage, cursorAfterRestart(order), absent);
}

export function passedAbsent(order: PlayOrder): readonly QueuedSong[] {
  const absent = absentOf(order);
  const ahead = [
    ...order.queue.map(queuedSongOf),
    ...entriesAfter(order.stage, cursorAfterRestart(order)).map(songOfEntry),
  ];
  const passed: QueuedSong[] = [];
  for (const song of ahead) {
    if (song === null || !isAbsentSong(absent, song)) break;
    passed.push(song);
  }
  return passed;
}

export const absentAhead = (order: PlayOrder): QueuedSong | null =>
  passedAbsent(order)[0] ?? null;

export function wrapOf(order: PlayOrder): Wrap | null {
  const { round, stage } = order;
  if (round?.all !== true) return null;
  if (aheadOf(order) !== undefined) return null;
  const absent = absentOf(order);
  const restartsSetlist = setlistWraps(stage, absent);
  if (stage.setlistId !== null && !restartsSetlist) return null;
  const songs = round.played.filter((song) => !isAbsentSong(absent, song));
  if (!restartsSetlist && songs.length === 0) return null;
  return { songs, restartsSetlist };
}

export function upNext(order: PlayOrder): UpNext | undefined {
  const ahead = aheadOf(order);
  if (ahead !== undefined) return ahead;
  const wrap = wrapOf(order);
  if (wrap === null) return undefined;
  const [song] = wrap.songs;
  if (song !== undefined) return { source: UP_NEXT_SOURCE.queue, song };
  return setlistUpNext(order.stage, null, absentOf(order));
}

export function upcoming(order: PlayOrder): Upcoming {
  const wrap = wrapOf(order);
  const cursor = wrap === null ? cursorAfterRestart(order) : null;
  return {
    pending: wrap?.songs ?? [],
    setlist: entriesAfter(order.stage, cursor),
  };
}

export type PlayAdvance = Extract<
  Advance,
  { readonly kind: typeof ADVANCE.stems | typeof ADVANCE.song }
>;

export const isPlayAdvance = (next: Advance): next is PlayAdvance =>
  next.kind === ADVANCE.stems || next.kind === ADVANCE.song;

export function songOfPlay(next: PlayAdvance): QueuedSong {
  return next.kind === ADVANCE.song
    ? { kind: 'song', id: next.songId }
    : { kind: 'stems', id: next.stemSetId };
}

export function queuedSongOfAdvance(advance: Advance): QueuedSong | null {
  if (advance.kind === ADVANCE.song)
    return { kind: 'song', id: advance.songId };
  if (advance.kind !== ADVANCE.stems || advance.setlistItemId !== null)
    return null;
  return { kind: 'stems', id: advance.stemSetId };
}

function itemIdOf(advance: Advance): number | null {
  if (advance.kind === ADVANCE.open) return advance.entry.item.id;
  return advance.kind === ADVANCE.stems ? advance.setlistItemId : null;
}

export function advanceSkipped(
  expected: UpNext | undefined,
  advance: Advance,
): boolean {
  if (expected === undefined) return false;
  if (expected.source === UP_NEXT_SOURCE.setlist)
    return itemIdOf(advance) !== expected.entry.item.id;
  const queued = queuedSongOfAdvance(advance);
  return queued === null || !sameQueuedSong(queued, expected.song);
}

export function kindOfUpNext(next: UpNext): PlayerKind {
  return next.source === UP_NEXT_SOURCE.queue ? next.song.kind : 'stems';
}

export function skippedKindOf(
  expected: UpNext | undefined,
  advance: Advance,
): PlayerKind | null {
  return expected !== undefined && advanceSkipped(expected, advance)
    ? kindOfUpNext(expected)
    : null;
}

export function advanceOf(next: UpNext | undefined): Advance {
  if (next === undefined) return { kind: ADVANCE.end };
  if (next.source === UP_NEXT_SOURCE.queue) {
    const { song } = next;
    return song.kind === 'song'
      ? { kind: ADVANCE.song, songId: song.id }
      : { kind: ADVANCE.stems, stemSetId: song.id, setlistItemId: null };
  }
  const { entry } = next;
  if (isPresetEntry(entry)) return { kind: ADVANCE.open, entry };
  return {
    kind: ADVANCE.stems,
    stemSetId: entry.stemSetId,
    setlistItemId: entry.item.id,
  };
}
