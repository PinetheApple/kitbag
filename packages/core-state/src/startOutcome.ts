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

export interface StartWatch {
  readonly started: (result: Promise<number>, refused: () => void) => void;
  readonly superseded: () => void;
}

export function startWatch(): StartWatch {
  let latest = 0;
  return {
    started: (result, refused) => {
      const mine = ++latest;
      onStartRefused(result, () => {
        if (mine === latest) refused();
      });
    },
    superseded: () => {
      latest++;
    },
  };
}
