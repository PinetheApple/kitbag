import { useMemo } from 'react';

import { useSongLibrary } from '../songLibrary/useSongLibrary.ts';
import { librarySongsOf, type LibrarySongs } from './queuedSongText.ts';

export function useLibrarySongs(): LibrarySongs {
  const rows = useSongLibrary((s) => s.rows);
  return useMemo(() => librarySongsOf(rows), [rows]);
}
