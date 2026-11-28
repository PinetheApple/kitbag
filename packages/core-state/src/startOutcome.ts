import { KB_RESULT } from '@kitbag/core-native';

export function onStartRefused(
  started: Promise<number>,
  refused: () => void,
): void {
  void started
    .catch(() => KB_RESULT.KB_ERROR_INTERNAL)
    .then((result) => {
      if (result !== KB_RESULT.KB_OK) refused();
    });
}
