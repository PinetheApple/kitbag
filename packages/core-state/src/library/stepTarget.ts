import type { QueuedSong } from '@kitbag/core-db';

import {
  isAbsentEntry,
  NO_ABSENT_KINDS,
  songsOfEntries,
} from '../playOrder/absent.ts';
import type { PlayerKind } from '../playOrder/order.ts';
import {
  activeSetlistOf,
  indexIn,
  stagePositionOf,
  steppedEntry,
  type SongStep,
  type StagePosition,
} from './setlistPosition.ts';
import type { SetlistEntry } from './snapshot.ts';
import type { LibraryState } from './store.ts';

export interface StepTarget {
  readonly entry: SetlistEntry;
  readonly setlistId: number;
  readonly passedAbsent: readonly QueuedSong[];
}

export interface PlayableStep {
  readonly entry: SetlistEntry | undefined;
  readonly passed: readonly SetlistEntry[];
}

export function stepPastAbsent(
  entries: readonly SetlistEntry[],
  position: StagePosition | null,
  step: SongStep,
  wraps: boolean,
  absent: readonly PlayerKind[],
): PlayableStep {
  const passed: SetlistEntry[] = [];
  let from = position;
  for (;;) {
    const entry = steppedEntry(entries, from, step, wraps);
    if (entry === undefined) return { entry, passed };
    const backOnStage = passed.length > 0 && entry.item.id === position?.itemId;
    if (backOnStage || passed.includes(entry))
      return { entry: undefined, passed };
    if (!isAbsentEntry(absent, entry)) return { entry, passed };
    passed.push(entry);
    from = { itemId: entry.item.id };
  }
}

type Stage = Pick<LibraryState, 'setlists' | 'entries' | 'loaded'>;

export function stepTarget(
  state: Stage,
  step: SongStep,
  wraps: boolean,
  absent: readonly PlayerKind[] = NO_ABSENT_KINDS,
): StepTarget | undefined {
  const active = activeSetlistOf(state.setlists);
  if (active === undefined) return undefined;
  const setlistId = active.setlist.id;
  const entries = state.entries[setlistId] ?? [];
  const position = stagePositionOf(state.loaded, setlistId);
  const { entry, passed } = stepPastAbsent(
    entries,
    position,
    step,
    wraps,
    absent,
  );
  if (entry === undefined) return undefined;
  return { entry, setlistId, passedAbsent: songsOfEntries(passed) };
}

export function wasDeleted(state: Stage, target: StepTarget): boolean {
  return indexIn(state.entries[target.setlistId], target.entry.item.id) < 0;
}

export function serialised() {
  let tail: Promise<unknown> = Promise.resolve();
  return <T>(task: () => Promise<T>): Promise<T> => {
    const run = tail.then(task, task);
    tail = run.catch(() => undefined);
    return run;
  };
}
