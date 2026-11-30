import { StartFailedSnackbar } from '@kitbag/core-design';
import { useMetronomeStartFailure } from '@kitbag/core-state';

import { ABOVE_TRANSPORT } from './snackbarPlacement.ts';

export function MetronomeStartFailed({
  bottomInset,
}: {
  readonly bottomInset: number;
}) {
  return (
    <StartFailedSnackbar
      failure={useMetronomeStartFailure()}
      bottom={bottomInset + ABOVE_TRANSPORT}
    />
  );
}
