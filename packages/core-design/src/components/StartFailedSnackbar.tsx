import { useEffect } from 'react';

import { START_FAILED_MESSAGE, TRY_AGAIN_LABEL } from '../startFailedText.ts';
import { Snackbar } from './Snackbar.tsx';

export interface StartFailedSnackbarProps {
  readonly failedAt: number | null;
  readonly bottom: number;
  readonly onTryAgain: () => void;
  readonly onDismiss: () => void;
}

function useDismissOnLeave(onDismiss: () => void) {
  useEffect(() => onDismiss, [onDismiss]);
}

export function StartFailedSnackbar({
  failedAt,
  bottom,
  onTryAgain,
  onDismiss,
}: StartFailedSnackbarProps) {
  useDismissOnLeave(onDismiss);
  if (failedAt === null) return null;
  return (
    <Snackbar
      key={failedAt}
      persistent
      message={START_FAILED_MESSAGE}
      actionLabel={TRY_AGAIN_LABEL}
      bottom={bottom}
      onAction={onTryAgain}
    />
  );
}
