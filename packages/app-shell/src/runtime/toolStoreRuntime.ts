import { flushToolStores } from '@kitbag/core-state';

import { onAppBackground } from './appState';

function flushOnBackground(): void {
  void flushToolStores();
}

onAppBackground(flushOnBackground);
