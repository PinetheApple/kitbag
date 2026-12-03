import {
  useRowFailure,
  useRowFiles,
  useSongLibrary,
  type AnalysisFailure,
  type LibraryRow,
  type RowFiles,
} from '@kitbag/core-state';

function useSongRow(songId: number): LibraryRow | null {
  return useSongLibrary(
    (s) =>
      s.rows.find((row) => row.kind === 'song' && row.id === songId) ?? null,
  );
}

export function useSongFailure(songId: number): AnalysisFailure | null {
  return useRowFailure(useSongRow(songId));
}

export function useSongFiles(songId: number): RowFiles | null {
  return useRowFiles(useSongRow(songId));
}
