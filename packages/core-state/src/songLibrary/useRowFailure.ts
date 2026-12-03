import type { LibraryRow } from '@kitbag/core-db';

import type { RowFiles } from '../storage/missingRows.ts';
import { rowFilesOf } from './availability.ts';
import { analysisFailure, type AnalysisFailure } from './logic.ts';
import { useSongLibrary } from './useSongLibrary.ts';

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
