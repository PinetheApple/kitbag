import type { QueuedSong } from '@kitbag/core-db';
import { createStore } from 'zustand/vanilla';

import { isPresetEntry, type SetlistEntry } from '../library/snapshot.ts';
import type { PlayerKind } from './order.ts';

export interface AbsentPlayer {
  readonly kind: PlayerKind;
  readonly tool: string;
}

export interface AbsentPlayersState {
  readonly absent: readonly AbsentPlayer[];
}

export const NO_ABSENT_KINDS: readonly PlayerKind[] = [];

export const absentPlayersStore = createStore<AbsentPlayersState>(() => ({
  absent: [],
}));

export function setAbsentPlayers(absent: readonly AbsentPlayer[]): void {
  absentPlayersStore.setState({ absent });
}

export const kindsOf = (
  absent: readonly AbsentPlayer[],
): readonly PlayerKind[] => absent.map(({ kind }) => kind);

export const absentKindsNow = (): readonly PlayerKind[] =>
  kindsOf(absentPlayersStore.getState().absent);

export function isAbsentSong(
  absent: readonly PlayerKind[],
  song: QueuedSong,
): boolean {
  return absent.includes(song.kind);
}

export function songOfEntry(entry: SetlistEntry): QueuedSong | null {
  return isPresetEntry(entry) ? null : { kind: 'stems', id: entry.stemSetId };
}

export function songsOfEntries(entries: readonly SetlistEntry[]): QueuedSong[] {
  return entries.flatMap((entry) => songOfEntry(entry) ?? []);
}

export function isAbsentEntry(
  absent: readonly PlayerKind[],
  entry: SetlistEntry,
): boolean {
  const song = songOfEntry(entry);
  return song !== null && isAbsentSong(absent, song);
}

export function absentPlayerOfSong(
  absent: readonly AbsentPlayer[],
  song: QueuedSong,
): AbsentPlayer | undefined {
  return absent.find(({ kind }) => kind === song.kind);
}

export function absentPlayerOfEntry(
  absent: readonly AbsentPlayer[],
  entry: SetlistEntry,
): AbsentPlayer | undefined {
  const song = songOfEntry(entry);
  return song === null ? undefined : absentPlayerOfSong(absent, song);
}

export function firstPlayable(
  songs: readonly QueuedSong[],
  absent: readonly PlayerKind[],
): QueuedSong | undefined {
  return songs.find((song) => !isAbsentSong(absent, song));
}
