import { getToolsStore } from '@kitbag/core-state';
import { create } from 'react-test-renderer';
import { describe, expect, it } from 'vitest';

import { drillHost } from './drill.test-helper.ts';
import { register } from './register.ts';

describe('drill', () => {
  it('registers', () => {
    expect(register(drillHost()).id).toBe('drill');
    expect(create).toBeDefined();
    expect(getToolsStore).toBeDefined();
  });
});
