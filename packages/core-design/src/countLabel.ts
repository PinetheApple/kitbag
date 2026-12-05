export const SONG_NOUNS = ['song', 'songs'] as const;
export const STEM_SONG_NOUNS = ['stem song', 'stem songs'] as const;
export const SONG_KIND_NOUNS = {
  song: SONG_NOUNS,
  stems: STEM_SONG_NOUNS,
} as const;

export function countLabel(count: number, one: string, many: string): string {
  return `${String(count)} ${count === 1 ? one : many}`;
}
