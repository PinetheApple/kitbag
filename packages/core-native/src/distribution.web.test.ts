import { describe, expect, it } from 'vitest';

import { downloadsTools, getDistribution } from './distribution.web.ts';

describe('distribution (web)', () => {
  it('downloads no tools and names no distribution', () => {
    expect(downloadsTools()).toBe(false);
    expect(() => getDistribution()).toThrow();
  });
});
