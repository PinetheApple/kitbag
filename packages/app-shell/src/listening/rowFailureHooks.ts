import {
  analysisFailure,
  rowFilesOf,
  useSongLibrary,
  type AnalysisFailure,
  type LibraryRow,
  type RowFiles,
} from '@kitbag/core-state';

export function useRowFiles(row: LibraryRow | null): RowFiles | null {
  return useSongLibrary((s) =>
    row === null ? null : rowFilesOf(s.rowFiles, row),
  );
}

export function useRowFailure(row: LibraryRow | null): AnalysisFailure | null {
  const codes = useSongLibrary((s) => s.codes);
  const files = useRowFiles(row);
  return row?.kind === 'song' ? analysisFailure(row, codes, files) : null;
}
