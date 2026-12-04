import { beforeEach, expect, it, vi } from 'vitest';

import { KB_RESULT, KB_TUNER_A4_HZ } from '@kitbag/core-native';

const native = vi.hoisted(() => ({
  tunerSetA4: vi.fn<(hz: number) => Promise<number>>(),
}));

vi.mock('@kitbag/core-native', async (original) => ({
  ...(await original<Record<string, unknown>>()),
  getKitbagCommands: () => native,
}));

function settle(): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, 0);
  });
}

beforeEach(() => {
  vi.resetModules();
  vi.clearAllMocks();
  native.tunerSetA4.mockResolvedValue(KB_RESULT.KB_OK);
});

it('sends the default A4 once when imported', async () => {
  await import('./a4Runtime');
  await settle();
  expect(native.tunerSetA4).toHaveBeenCalledTimes(1);
  expect(native.tunerSetA4).toHaveBeenCalledWith(KB_TUNER_A4_HZ.default);
});
