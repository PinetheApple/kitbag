import { afterEach, describe, expect, it } from 'vitest';

import {
  installedHostOrUndefined,
  KITBAG_HOST_OBJECT_KEY,
  publishHost,
  type KitbagHostObject,
} from './KitbagHostObject.ts';

const HOST = { bar_phase: 0.5 } as KitbagHostObject;

afterEach(() => {
  Reflect.deleteProperty(globalThis, KITBAG_HOST_OBJECT_KEY);
});

describe('host access', () => {
  it('reads undefined before the HostObject is published', () => {
    expect(installedHostOrUndefined()).toBeUndefined();
  });

  it('reads the HostObject publishHost put on this runtime', () => {
    publishHost(HOST);
    expect(installedHostOrUndefined()).toBe(HOST);
    expect(Reflect.get(globalThis, KITBAG_HOST_OBJECT_KEY)).toBe(HOST);
  });

  it.each([installedHostOrUndefined, publishHost])(
    '%o is worklet-marked',
    (access) => {
      expect(String(access)).toMatch(
        /^function \w+\([^)]*\) \{\s*['"]worklet['"]/,
      );
    },
  );
});
