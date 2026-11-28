import {
  useLiveSongPlayer,
  useLiveStemPlayer,
  useShownSongId,
} from '@kitbag/core-state';

export interface StartFailure {
  readonly failedAt: number | null;
  readonly retry: () => void;
  readonly dismiss: () => void;
}

export function useMiniPlayerStartFailed(): StartFailure {
  const song: StartFailure = {
    failedAt: useLiveSongPlayer((s) => s.startFailedAt),
    retry: useLiveSongPlayer((s) => s.retryStart),
    dismiss: useLiveSongPlayer((s) => s.dismissStartFailed),
  };
  const stem: StartFailure = {
    failedAt: useLiveStemPlayer((s) => s.startFailedAt),
    retry: useLiveStemPlayer((s) => s.retryStart),
    dismiss: useLiveStemPlayer((s) => s.dismissStartFailed),
  };
  return useShownSongId() === null ? stem : song;
}
