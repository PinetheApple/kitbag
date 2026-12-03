import { useMetronome } from './metronome/useMetronome.ts';
import { useShownSong } from './playOrder/nowPlaying.ts';
import { useLiveSongPlayer } from './songPlayer/useSongPlayer.ts';
import { useLiveStemPlayer } from './stemPlayer/useStemPlayer.ts';

export function useMetronomeStartFailure() {
  return {
    failedAt: useMetronome((s) => s.startFailedAt),
    retry: useMetronome((s) => s.start),
    dismiss: useMetronome((s) => s.dismissStartFailed),
  };
}

export function useSongStartFailure() {
  return {
    failedAt: useLiveSongPlayer((s) => s.startFailedAt),
    retry: useLiveSongPlayer((s) => s.retryStart),
    dismiss: useLiveSongPlayer((s) => s.dismissStartFailed),
  };
}

export function useStemStartFailure() {
  return {
    failedAt: useLiveStemPlayer((s) => s.startFailedAt),
    retry: useLiveStemPlayer((s) => s.retryStart),
    dismiss: useLiveStemPlayer((s) => s.dismissStartFailed),
  };
}

export function useMiniPlayerStartFailure() {
  const song = useSongStartFailure();
  const stem = useStemStartFailure();
  return useShownSong()?.kind === 'song' ? song : stem;
}
