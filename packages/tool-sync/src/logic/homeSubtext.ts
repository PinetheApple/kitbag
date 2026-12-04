export const UNLOCKED_SUBTEXT = 'Sync to Spotify & more';

export function homeSubtext(locked: string | undefined): string {
  return locked ?? UNLOCKED_SUBTEXT;
}
