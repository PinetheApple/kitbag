import { beforeEach, describe, expect, it, vi } from 'vitest';

const perform = vi.hoisted(() =>
  vi.fn<(effect: string) => Promise<void>>(() => Promise.resolve()),
);

vi.mock('expo-haptics', () => ({
  AndroidHaptics: {
    Confirm: 'confirm',
    Reject: 'reject',
    Segment_Tick: 'segment-tick',
  },
  performAndroidHapticsAsync: perform,
}));
vi.mock('react-native', () => ({ Platform: { OS: 'android' } }));

const { confirmHaptic, rejectHaptic, setHapticsEnabled, tickHaptic } =
  await import('./haptics.ts');

describe('haptics setting', () => {
  beforeEach(() => {
    perform.mockClear();
    setHapticsEnabled(true);
  });

  it('plays every effect while haptics are on', () => {
    confirmHaptic();
    rejectHaptic();
    tickHaptic();
    expect(perform.mock.calls).toEqual([
      ['confirm'],
      ['reject'],
      ['segment-tick'],
    ]);
  });

  it('plays no effect while haptics are off', () => {
    setHapticsEnabled(false);
    confirmHaptic();
    rejectHaptic();
    tickHaptic();
    expect(perform).not.toHaveBeenCalled();
  });
});
