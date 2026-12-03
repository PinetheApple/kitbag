import { beforeEach, describe, expect, it, vi } from 'vitest';

import { KB_DISTRIBUTION } from './generated/nativeConstants.gen.ts';

const commands = vi.hoisted(() => ({ getConstants: vi.fn() }));

vi.mock('./NativeKitbagCommands', () => ({
  getKitbagCommands: () => commands,
}));

const { downloadsTools, getDistribution } = await import('./distribution.ts');

function nativeReports(distribution: string): void {
  commands.getConstants.mockReturnValue({
    versionName: '1.0.0',
    versionCode: 100_000,
    distribution,
  });
}

describe('distribution (native)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('the github build downloads tools', () => {
    nativeReports(KB_DISTRIBUTION.github);
    expect(getDistribution()).toBe(KB_DISTRIBUTION.github);
    expect(downloadsTools()).toBe(true);
  });

  it('the fdroid build compiles them in', () => {
    nativeReports(KB_DISTRIBUTION.fdroid);
    expect(getDistribution()).toBe(KB_DISTRIBUTION.fdroid);
    expect(downloadsTools()).toBe(false);
  });

  it('refuses a distribution the generated constants do not name', () => {
    nativeReports('DISTRIBUTION_SIDELOAD');
    expect(() => getDistribution()).toThrow('DISTRIBUTION_SIDELOAD');
  });
});
