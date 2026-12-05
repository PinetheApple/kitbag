import { describe, expect, it, vi } from 'vitest';

import { KB_TOOL_LIFECYCLE } from './generated/nativeConstants.gen.ts';
import type { ToolCatalogueTool } from './NativeKitbagTools';

vi.mock('./NativeKitbagTools', () => ({ getKitbagTools: vi.fn() }));

const real = await import('./toolInstaller.ts');
const stub = await import('./toolInstaller.fdroid.ts');

const TOOL = {
  lifecycle: KB_TOOL_LIFECYCLE.pausedByKitbag,
} as Partial<ToolCatalogueTool> as ToolCatalogueTool;

describe('toolInstaller (fdroid)', () => {
  it('exports what the downloading build exports', () => {
    expect(Object.keys(stub).sort()).toEqual(Object.keys(real).sort());
  });

  it('refuses to install or check status', async () => {
    expect(() => stub.nativeToolInstaller()).toThrow();
    await expect(stub.checkToolStatus()).rejects.toThrow();
    await expect(stub.installBundledTool('tuner')).rejects.toThrow();
  });

  it('still reads a lifecycle', () => {
    expect(stub.toolLifecycle(TOOL)).toEqual(real.toolLifecycle(TOOL));
  });
});
