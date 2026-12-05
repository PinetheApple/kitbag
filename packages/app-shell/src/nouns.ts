import { countLabel, SONG_NOUNS, STEM_SONG_NOUNS } from '@kitbag/core-design';
import type { LibraryView } from '@kitbag/core-state';

export { SONG_NOUNS, STEM_SONG_NOUNS };
export const TOOL_NOUNS = ['tool', 'tools'] as const;

const VIEW_NOUNS: Readonly<Record<LibraryView, readonly [string, string]>> = {
  songs: SONG_NOUNS,
  stems: STEM_SONG_NOUNS,
};

export function viewCountLabel(
  count: number,
  view: LibraryView,
): string | null {
  if (count === 0) return null;
  const [one, many] = VIEW_NOUNS[view];
  return countLabel(count, one, many);
}
