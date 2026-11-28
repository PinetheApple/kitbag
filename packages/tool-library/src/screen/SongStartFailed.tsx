import {
  snackbar,
  StartFailedSnackbar,
  useDropWhileAway,
} from '@kitbag/core-design';
import { useSongStartFailure } from '@kitbag/core-state';

export function SongStartFailed({ focused }: { readonly focused: boolean }) {
  const failure = useSongStartFailure();
  useDropWhileAway(focused, failure.dismiss);
  return <StartFailedSnackbar failure={failure} bottom={snackbar.aboveDock} />;
}
