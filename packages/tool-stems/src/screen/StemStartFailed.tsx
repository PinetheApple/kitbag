import { snackbar, StartFailedSnackbar } from '@kitbag/core-design';
import { useLiveStemPlayer } from '@kitbag/core-state';

export function StemStartFailed() {
  const failedAt = useLiveStemPlayer((s) => s.startFailedAt);
  const retry = useLiveStemPlayer((s) => s.retryStart);
  const dismiss = useLiveStemPlayer((s) => s.dismissStartFailed);
  return (
    <StartFailedSnackbar
      failedAt={failedAt}
      bottom={snackbar.aboveDock}
      onTryAgain={retry}
      onDismiss={dismiss}
    />
  );
}
