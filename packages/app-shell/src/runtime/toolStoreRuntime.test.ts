import type { AppStateStatus } from 'react-native';
import { expect, it, vi } from 'vitest';

const appState = vi.hoisted(() => {
  const handlers: ((state: AppStateStatus) => void)[] = [];
  return {
    handlers,
    addEventListener: (
      _event: string,
      handler: (state: AppStateStatus) => void,
    ) => {
      handlers.push(handler);
    },
  };
});
const flushToolStores = vi.hoisted(() => vi.fn(() => Promise.resolve()));

vi.mock('react-native', () => ({ AppState: appState }));
vi.mock('@kitbag/core-state', () => ({ flushToolStores }));

await import('./toolStoreRuntime.ts');

function moveApp(state: AppStateStatus) {
  appState.handlers.forEach((handler) => {
    handler(state);
  });
}

it('saves pending tool settings when the app goes to the background', () => {
  moveApp('inactive');
  expect(flushToolStores).not.toHaveBeenCalled();

  moveApp('background');

  expect(flushToolStores).toHaveBeenCalledOnce();
});
