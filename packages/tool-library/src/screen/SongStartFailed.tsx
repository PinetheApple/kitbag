import { snackbar, StartFailedSnackbar } from '@kitbag/core-design';
import { useLiveSongPlayer } from '@kitbag/core-state';

export function SongStartFailed() {
  const failedAt = useLiveSongPlayer((s) => s.startFailedAt);
  const retry = useLiveSongPlayer((s) => s.retryStart);
  const dismiss = useLiveSongPlayer((s) => s.dismissStartFailed);
  return (
    <StartFailedSnackbar
      failedAt={failedAt}
      bottom={snackbar.aboveDock}
      onTryAgain={retry}
      onDismiss={dismiss}
    />
  );
}
