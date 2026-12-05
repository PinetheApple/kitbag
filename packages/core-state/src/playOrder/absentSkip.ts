import type { QueuedSong } from '@kitbag/core-db';

import { songLibraryStore } from '../songLibrary/store.ts';
import { absentPlayersStore } from './absent.ts';
import {
  absentSkipOf,
  librarySongsOf,
  type SkippedSong,
} from './queuedSongText.ts';

export function absentSkipNow(
  songs: readonly QueuedSong[],
): SkippedSong | null {
  return absentSkipOf(
    songs,
    librarySongsOf(songLibraryStore.getState().rows),
    absentPlayersStore.getState().absent,
  );
}
