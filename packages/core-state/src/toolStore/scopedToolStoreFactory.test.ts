import { describe, expect, it, vi } from 'vitest';

import { memoryToolData } from './memoryToolData.test-helper.ts';
import { scopedToolStoreFactory } from './scopedToolStoreFactory.ts';

const DEFAULTS = { root: 'A' };

describe('scopedToolStoreFactory', () => {
  it('hands back the same store for a key it already persists', () => {
    const factory = scopedToolStoreFactory(memoryToolData().data, vi.fn());
    const first = factory.createToolStore(DEFAULTS, {
      persist: { key: 'settings' },
    });
    expect(
      factory.createToolStore(DEFAULTS, { persist: { key: 'settings' } }),
    ).toBe(first);
    expect(
      factory.createToolStore(DEFAULTS, { persist: { key: 'layout' } }),
    ).not.toBe(first);
  });

  it('reports whether every persisted store read its saved state', async () => {
    const read = scopedToolStoreFactory(memoryToolData().data, vi.fn());
    read.createToolStore(DEFAULTS, { persist: { key: 'settings' } });
    expect(await read.hydrated()).toBe(true);

    const { data } = memoryToolData();
    const unreadable = scopedToolStoreFactory(
      { ...data, get: () => Promise.reject(new Error('E_READ')) },
      vi.fn(),
    );
    unreadable.createToolStore(DEFAULTS, { persist: { key: 'settings' } });
    expect(await unreadable.hydrated()).toBe(false);
  });
});
