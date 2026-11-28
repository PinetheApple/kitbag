import {
  snackbar,
  StartFailedSnackbar,
  useDropWhileAway,
} from '@kitbag/core-design';
import { useStemStartFailure } from '@kitbag/core-state';

export function StemStartFailed({ focused }: { readonly focused: boolean }) {
  const failure = useStemStartFailure();
  useDropWhileAway(focused, failure.dismiss);
  return <StartFailedSnackbar failure={failure} bottom={snackbar.aboveDock} />;
}
