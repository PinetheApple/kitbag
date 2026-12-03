import { useShownSong } from '../playOrder/nowPlaying.ts';
import { useLiveSongPlayer } from '../songPlayer/useSongPlayer.ts';
import { useLiveStemPlayer } from '../stemPlayer/useStemPlayer.ts';
import { viewPlayLabel } from './viewText.ts';

export function useViewPlayLabel(
  title: string,
  viewing: boolean,
): string | undefined {
  const shown = useShownSong();
  const songTitle = useLiveSongPlayer((s) => s.title);
  const stemTitle = useLiveStemPlayer((s) => s.title);
  if (!viewing || shown === null) return undefined;
  return viewPlayLabel(title, shown.kind === 'stems' ? stemTitle : songTitle);
}
