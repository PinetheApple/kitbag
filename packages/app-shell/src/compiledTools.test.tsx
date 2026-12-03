import type { ToolDrone } from '@kitbag/core-plugin-api';
import { getToolsStore } from '@kitbag/core-state';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { TOOL_ID } from '@/home/registry';

vi.mock('@/toolHost/toolHost', async () => {
  const { fakeHost } =
    await import('@kitbag/tool-drone/src/testing/fakeHost.test-helper.ts');
  return { toolHost: fakeHost().host };
});
vi.mock('@/listening/listening', () => ({ listening: {} }));
vi.mock('@kitbag/tool-metronome', () => ({
  countInLabel: vi.fn(),
  useCustomSoundViews: vi.fn(),
}));
vi.mock('@kitbag/tool-stems', () => ({ register: () => ({ id: 'stems' }) }));
vi.mock('@kitbag/tool-sync', () => ({ register: () => ({ id: 'sync' }) }));
vi.mock('@kitbag/tool-tuner', () => ({ register: () => ({ id: 'tuner' }) }));

const intonation = vi.hoisted(() => ({
  host: undefined as object | undefined,
  droneAtRegister: undefined as ToolDrone | undefined,
}));
vi.mock('@kitbag/tool-intonation', () => ({
  register: (host: { readonly drone?: ToolDrone }) => {
    intonation.host = host;
    intonation.droneAtRegister = host.drone;
    return { id: 'intonation' };
  },
}));

const { compiledTools } = await import('./compiledTools.ts');

afterEach(() => {
  getToolsStore().getState().setOff([]);
});

describe('compiledTools', () => {
  it('publishes the registered drone on the shared host', () => {
    expect(compiledTools.host.drone).toBe(compiledTools.drone.drone);
  });

  it('withdraws it while the Drone is switched off', () => {
    getToolsStore().getState().setOff([TOOL_ID.drone]);
    expect(compiledTools.host.drone).toBeUndefined();
  });

  it('registers the Intonation trainer on the shared host', () => {
    expect(intonation.host).toBe(compiledTools.host);
    expect(compiledTools.intonation.id).toBe(TOOL_ID.intonation);
  });

  it('registers it once the drone is on the host', () => {
    expect(intonation.droneAtRegister).toBe(compiledTools.drone.drone);
  });
});
