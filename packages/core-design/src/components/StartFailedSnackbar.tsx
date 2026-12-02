import { useEffect } from 'react';

import { TRY_AGAIN_LABEL } from '../actionLabels.ts';
import { START_FAILED_MESSAGE } from '../startFailedText.ts';
import { Snackbar } from './Snackbar.tsx';

export interface StartFailure {
  readonly failedAt: number | null;
  readonly retry: () => void;
  readonly dismiss: () => void;
}

export interface StartFailedSnackbarProps {
  readonly failure: StartFailure;
  readonly bottom: number;
}

export function useDropWhileAway(focused: boolean, dismiss: () => void) {
  useEffect(() => {
    if (!focused) return undefined;
    dismiss();
    return dismiss;
  }, [focused, dismiss]);
}

function useDismissOnLeave(dismiss: () => void) {
  useEffect(() => dismiss, [dismiss]);
}

export function StartFailedSnackbar({
  failure,
  bottom,
}: StartFailedSnackbarProps) {
  const { failedAt, retry, dismiss } = failure;
  useDismissOnLeave(dismiss);
  if (failedAt === null) return null;
  return (
    <Snackbar
      key={failedAt}
      persistent
      message={START_FAILED_MESSAGE}
      actionLabel={TRY_AGAIN_LABEL}
      bottom={bottom}
      onAction={retry}
    />
  );
}
