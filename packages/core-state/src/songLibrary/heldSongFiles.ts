import type { HeldSongFiles } from '@kitbag/core-db';

import type { FileWorkTracker } from './fileWork.ts';
import {
  songFolder,
  songRemovals,
  type Removal,
  type SongRemoval,
} from './logic.ts';
import type { SongFileRecord } from './runtime.ts';
import type { SongLibraryDeps } from './store.ts';
import { deleteLeftovers, loadCodes, warn, type Get } from './storeSupport.ts';

export async function deleteHeldSongFiles(
  deps: SongLibraryDeps,
  songId: number,
  removals: readonly Removal[],
  label: string,
): Promise<void> {
  if (!(await deleteLeftovers(deps.files(), removals, label))) return;
  try {
    await deps.records().releaseSongFiles(songId);
  } catch (error) {
    warn(`held files of ${label} not released`, error);
  }
}

function pathsInUse(rows: readonly SongFileRecord[]): Set<string> {
  return new Set(
    rows.flatMap(({ filePath, waveformPath }) =>
      waveformPath === null ? [filePath] : [filePath, waveformPath],
    ),
  );
}

function inUse(removal: SongRemoval, paths: Set<string>, songsDir: string) {
  if (removal.kind === 'file') return paths.has(removal.path);
  const folder = `${songFolder(songsDir, removal.name)}/`;
  return [...paths].some((path) => path.startsWith(folder));
}

async function unusedRemovals(
  deps: SongLibraryDeps,
  removals: readonly SongRemoval[],
  songsDir: string,
  label: string,
): Promise<SongRemoval[] | null> {
  try {
    const paths = pathsInUse(await deps.records().listSongFiles());
    return removals.filter((removal) => !inUse(removal, paths, songsDir));
  } catch (error) {
    warn(`files of ${label} not finished`, error);
    return null;
  }
}

export async function songFilesInUse(
  deps: SongLibraryDeps,
  get: Get,
  removals: readonly SongRemoval[],
  label: string,
): Promise<boolean> {
  const codes = loadCodes(deps, get);
  if (codes === null) return false;
  const unused = await unusedRemovals(deps, removals, codes.songsDir, label);
  return unused !== null && unused.length < removals.length;
}

export async function deleteUnusedHeldSongFiles(
  deps: SongLibraryDeps,
  get: Get,
  songId: number,
  removals: readonly SongRemoval[],
  label: string,
): Promise<void> {
  const codes = loadCodes(deps, get);
  if (codes === null) return;
  const unused = await unusedRemovals(deps, removals, codes.songsDir, label);
  if (unused !== null) await deleteHeldSongFiles(deps, songId, unused, label);
}

export async function finishHeldSongDeletions(
  deps: SongLibraryDeps,
  get: Get,
  fileWork: FileWorkTracker,
): Promise<void> {
  // A delete or Undo in flight moves rows and the held record out of step, so
  // only a window with none running is trusted.
  const mark = fileWork.idleMark();
  const codes = loadCodes(deps, get);
  if (mark === null || codes === null) return;
  let held: readonly HeldSongFiles[];
  try {
    held = await deps.records().listHeldSongFiles();
  } catch (error) {
    warn('deleted song files not finished', error);
    return;
  }
  for (const files of held) {
    if (files.songId === get().deletedSong?.song.row.id) continue;
    const label = 'a deleted song';
    const removals = await unusedRemovals(
      deps,
      songRemovals(files, codes.songsDir),
      codes.songsDir,
      label,
    );
    if (removals === null || !fileWork.stillIdleSince(mark)) return;
    await deleteHeldSongFiles(deps, files.songId, removals, label);
  }
}
