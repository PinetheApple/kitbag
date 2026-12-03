import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  hasStoredWebPreferences,
  WEB_KEY_PREFIX,
} from './storedWebPreference.ts';

function storage(keys: readonly string[]) {
  return { length: keys.length, key: (index: number) => keys[index] ?? null };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('hasStoredWebPreferences', () => {
  it('finds a value an earlier visit stored', () => {
    vi.stubGlobal('localStorage', storage(['other', `${WEB_KEY_PREFIX}theme`]));
    expect(hasStoredWebPreferences()).toBe(true);
  });

  it('ignores keys another app stored', () => {
    vi.stubGlobal('localStorage', storage(['other.theme']));
    expect(hasStoredWebPreferences()).toBe(false);
  });

  it('reads as a first visit when storage is disabled', () => {
    vi.stubGlobal('localStorage', {
      get length(): number {
        throw new Error('SecurityError');
      },
    });
    expect(hasStoredWebPreferences()).toBe(false);
  });
});
