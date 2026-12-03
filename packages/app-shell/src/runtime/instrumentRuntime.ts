import { instrumentStore } from '@kitbag/core-state';

instrumentStore
  .getState()
  .push()
  .catch(() => undefined);
