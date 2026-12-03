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
});
