import type { QueuedSong } from '@kitbag/core-db';
import { createStore } from 'zustand/vanilla';

import { isPresetEntry, type SetlistEntry } from '../library/snapshot.ts';
import type { PlayerKind } from './order.ts';

export interface AbsentKind {
  readonly kind: PlayerKind;
  readonly tool: string;
}

export interface AbsentKindsState {
  readonly absent: readonly AbsentKind[];
}

export const NO_ABSENT_KINDS: readonly PlayerKind[] = [];

export const absentKindsStore = createStore<AbsentKindsState>(() => ({
  absent: [],
}));

export function setAbsentKinds(absent: readonly AbsentKind[]): void {
  absentKindsStore.setState({ absent });
}

export const kindsOf = (absent: readonly AbsentKind[]): readonly PlayerKind[] =>
  absent.map(({ kind }) => kind);

export const absentKindsNow = (): readonly PlayerKind[] =>
  kindsOf(absentKindsStore.getState().absent);

export function isAbsentSong(
  absent: readonly PlayerKind[],
  song: QueuedSong,
): boolean {
  return absent.includes(song.kind);
}

export function songOfEntry(entry: SetlistEntry): QueuedSong | null {
  return isPresetEntry(entry) ? null : { kind: 'stems', id: entry.stemSetId };
}

export function isAbsentEntry(
  absent: readonly PlayerKind[],
  entry: SetlistEntry,
): boolean {
  const song = songOfEntry(entry);
  return song !== null && isAbsentSong(absent, song);
}

export function firstPlayable(
  songs: readonly QueuedSong[],
  absent: readonly PlayerKind[],
): QueuedSong | undefined {
  return songs.find((song) => !isAbsentSong(absent, song));
}
