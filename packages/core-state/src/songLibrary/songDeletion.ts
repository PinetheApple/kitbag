import {
  ANALYSIS_STATUS,
  type DeletedSong,
  type LibraryRow,
} from '@kitbag/core-db';
import type { LibraryConstants } from '@kitbag/core-native';

import type { FileWorkTracker } from './fileWork.ts';
import { deleteUnusedHeldSongFiles } from './heldSongFiles.ts';
import { songRemovals, type Removal, type SongRemoval } from './logic.ts';
import { requeueAndRefresh, type OutdatedGridQueue } from './outdatedGrids.ts';
import { stemSetRemovals } from './stemBundleLogic.ts';
import type { SongLibraryDeps } from './store.ts';
import {
  deleteLeftovers,
  loadCodes,
  warn,
  type Get,
  type SetState,
} from './storeSupport.ts';

export interface DeletedLibrarySong {
  readonly title: string;
  readonly song: DeletedSong;
  readonly removals: readonly SongRemoval[];
  readonly at: number;
}

type DeletedRecord =
  | { readonly removals: Removal[]; readonly song?: undefined }
  | { readonly removals: SongRemoval[]; readonly song: DeletedSong };

const UNFINISHED: ReadonlySet<string> = new Set([
  ANALYSIS_STATUS.pending,
  ANALYSIS_STATUS.analyzing,
]);

async function deleteRecord(
  deps: SongLibraryDeps,
  queue: OutdatedGridQueue,
  row: LibraryRow,
  codes: LibraryConstants | null,
): Promise<DeletedRecord> {
  const records = deps.records();
  if (row.kind === 'stems') {
    const stemSet = await records.deleteStemSet(row.id);
    return { removals: stemSetRemovals(stemSet, codes?.stemsDir ?? null) };
  }
  const song = await records.deleteSong(row.id);
  if (song === undefined) return { removals: [] };
  deps.files().cancelAnalysis(song.row.filePath);
  await queue.settled(song.row.filePath);
  return { removals: songRemovals(song.row, codes?.songsDir ?? null), song };
}

async function restored(
  deps: SongLibraryDeps,
  { song, title }: DeletedLibrarySong,
): Promise<boolean> {
  try {
    return (await deps.records().restoreSong(song)).restored;
  } catch (error) {
    warn(`restoring ${title} failed`, error);
    return false;
  }
}

export function rowDeletion(
  deps: SongLibraryDeps,
  set: SetState,
  get: Get,
  queue: OutdatedGridQueue,
  fileWork: FileWorkTracker,
) {
  const dropDeletedSong = async () => {
    const { deletedSong } = get();
    if (deletedSong === null) return;
    set({ deletedSong: null });
    const { removals, title, song } = deletedSong;
    await deleteUnusedHeldSongFiles(deps, get, song.row.id, removals, title);
  };
  const remove = async (row: LibraryRow, undoable: boolean) => {
    let deleted: DeletedRecord;
    try {
      deleted = await deleteRecord(deps, queue, row, loadCodes(deps, get));
    } catch (error) {
      warn(`delete of ${row.title} failed`, error);
      set({ notice: { kind: 'deleteFailed', name: row.title } });
      return;
    }
    await get().refresh();
    const { song, removals } = deleted;
    if (song === undefined) {
      await deleteLeftovers(deps.files(), removals, row.title);
      return;
    }
    if (!undoable) {
      await deleteUnusedHeldSongFiles(
        deps,
        get,
        song.row.id,
        removals,
        row.title,
      );
      return;
    }
    await dropDeletedSong();
    set({
      deletedSong: { title: row.title, song, removals, at: deps.now() },
    });
  };
  const finishDelete = async ({
    song,
    removals,
    title,
  }: DeletedLibrarySong) => {
    await deleteUnusedHeldSongFiles(deps, get, song.row.id, removals, title);
    await get().refresh();
  };
  const undoDeleteSong = async () => {
    const { deletedSong } = get();
    if (deletedSong === null) return;
    set({ deletedSong: null });
    const { song } = deletedSong;
    if (!(await restored(deps, deletedSong))) {
      await finishDelete(deletedSong);
      return;
    }
    if (UNFINISHED.has(song.row.analysisStatus))
      await requeueAndRefresh(deps, get, song.row.id);
    else await get().refresh();
  };
  return {
    deleteRow: (row: LibraryRow) => fileWork.track(() => remove(row, false)),
    deleteRowWithUndo: (row: LibraryRow) =>
      fileWork.track(() => remove(row, true)),
    undoDeleteSong: () => fileWork.track(undoDeleteSong),
    dismissDeletedSong: dropDeletedSong,
  };
}
