import { StartFailedSnackbar } from '@kitbag/core-design';
import { useMetronome } from '@kitbag/core-state';

import { ABOVE_TRANSPORT } from './snackbarPlacement.ts';

export function MetronomeStartFailed({
  bottomInset,
}: {
  readonly bottomInset: number;
}) {
  const failedAt = useMetronome((s) => s.startFailedAt);
  const start = useMetronome((s) => s.start);
  const dismiss = useMetronome((s) => s.dismissStartFailed);
  return (
    <StartFailedSnackbar
      failedAt={failedAt}
      bottom={bottomInset + ABOVE_TRANSPORT}
      onTryAgain={start}
      onDismiss={dismiss}
    />
  );
}
