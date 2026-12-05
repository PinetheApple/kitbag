import { INSTALL_START, type ToolInstallStore } from '@kitbag/core-state';
import { describe, expect, it, vi } from 'vitest';

import { installEach } from './installEach.ts';

describe('installEach', () => {
  it('starts each tool in turn, past one that fails to start', async () => {
    const install = vi
      .fn<ToolInstallStore['install']>()
      .mockRejectedValueOnce(new Error('busy'))
      .mockResolvedValue(INSTALL_START.started);
    const onOptIn = vi.fn();

    await installEach(['a', 'b', 'c'], install, onOptIn);

    expect(install.mock.calls).toEqual([['a'], ['b'], ['c']]);
    expect(onOptIn).not.toHaveBeenCalled();
  });

  it('opens the opt-in and stops when downloads turn out to be off', async () => {
    const install = vi
      .fn<ToolInstallStore['install']>()
      .mockResolvedValue(INSTALL_START.optIn);
    const onOptIn = vi.fn();

    await installEach(['a', 'b'], install, onOptIn);

    expect(install.mock.calls).toEqual([['a']]);
    expect(onOptIn).toHaveBeenCalledOnce();
  });
});
