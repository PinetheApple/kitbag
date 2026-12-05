import {
  queuedSongOf,
  sameQueuedSong,
  type PlayQueueEntry,
  type PlayQueueRepository,
  type QueuedSong,
} from '@kitbag/core-db';

import { isAbsentSong, NO_ABSENT_KINDS } from './absent.ts';
import type { PlayerKind } from './order.ts';

export interface Commit {
  readonly write: () => Promise<unknown>;
  readonly revert: () => Promise<void>;
}

export interface QueueEdits {
  count: number;
}

export interface QueueDeps {
  readonly queue: () => PlayQueueRepository;
  readonly absentKinds?: () => readonly PlayerKind[];
}

interface QueueHolder {
  readonly queue: readonly PlayQueueEntry[];
  readonly playQueued: (song: QueuedSong) => Promise<void>;
  readonly refresh: () => Promise<void>;
}

interface Taken {
  readonly song: QueuedSong;
  readonly position: number;
}

export const absentKindsOf = (deps: QueueDeps): readonly PlayerKind[] =>
  deps.absentKinds?.() ?? NO_ABSENT_KINDS;

function takenThrough(
  songs: readonly QueuedSong[],
  song: QueuedSong,
  absent: readonly PlayerKind[],
) {
  const through = songs.findIndex((each) => sameQueuedSong(each, song));
  const reached = songs
    .slice(0, through + 1)
    .map((each, position): Taken => ({ song: each, position }));
  const taken = reached.filter((each) => !isAbsentSong(absent, each.song));
  return { taken, stepsOverAbsent: taken.length < reached.length };
}

export async function takeQueued(
  deps: QueueDeps,
  songs: readonly QueuedSong[],
  song: QueuedSong,
): Promise<void> {
  const absent = absentKindsOf(deps);
  const { taken, stepsOverAbsent } = takenThrough(songs, song, absent);
  if (!stepsOverAbsent) {
    await deps.queue().takeThrough(song);
    return;
  }
  for (const each of taken) await deps.queue().remove(each.song);
}

export function queueCommit(
  deps: QueueDeps,
  get: () => QueueHolder,
  edits: QueueEdits,
  song: QueuedSong,
): Commit {
  const songs = get().queue.map(queuedSongOf);
  const { taken } = takenThrough(songs, song, absentKindsOf(deps));
  let ours = edits.count;
  return {
    write: () => {
      const taking = get().playQueued(song);
      ours = edits.count;
      return taking;
    },
    revert: async () => {
      if (edits.count !== ours) return;
      for (const each of taken)
        await deps.queue().add(each.song, each.position);
      await get().refresh();
    },
  };
}
