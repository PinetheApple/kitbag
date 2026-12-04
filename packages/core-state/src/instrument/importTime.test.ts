import { expect, it, vi } from 'vitest';

vi.mock('@kitbag/core-native', () => ({}));

it('loads the instrument store and catalogue without reading core-native', async () => {
  const store = await import('./store.ts');
  const hook = await import('./useInstrument.ts');
  const catalogue = await import('./catalogue.ts');
  expect(typeof store.instrumentStore.getState).toBe('function');
  expect(typeof hook.useInstrument).toBe('function');
  expect(typeof catalogue.instruments).toBe('function');
});
