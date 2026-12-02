import { KB_RESULT } from '@kitbag/core-native';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { REANCHOR_INTERVAL_MS } from './store.ts';
import {
  BPM,
  call,
  fakePlayAlong,
  locked,
  settle,
  STANDALONE,
} from './store.test-helper.ts';

const FAILED = KB_RESULT.KB_ERROR_DEVICE_START_FAILED;
const MATCH = { kind: 'song', id: 3, bpm: 113 } as const;
const GRID = {
  beats: [8.9, 9.4, 9.95, 10.55, 11.2, 11.9, 12.65],
  downbeatIndices: [0, 4],
};

afterEach(() => {
  vi.useRealTimers();
});

function expectUnlocked(fake: ReturnType<typeof fakePlayAlong>) {
  expect(fake.store.getState().lock).toBeUndefined();
  expect(fake.calls).toContain(call('metronomeSelectSlot', STANDALONE));
}

describe('a play-along start the engine cannot make', () => {
  it('unlocks when the engine refuses an external-beat anchor', async () => {
    const fake = fakePlayAlong();
    fake.commands.metronomeAnchorExternal.mockResolvedValue(FAILED);
    locked(fake);
    expect(fake.store.getState().lock).toBeDefined();
    await settle();
    expectUnlocked(fake);
  });

  it('unlocks when the engine refuses a grid anchor', async () => {
    const fake = fakePlayAlong({ grid: GRID });
    fake.commands.metronomeAnchorGrid.mockResolvedValue(FAILED);
    fake.store.getState().watchLibrary();
    fake.ladder.found(MATCH);
    await settle();
    await fake.store.getState().acceptOffer();
    await settle();
    expect(fake.gridAnchors()).toHaveLength(1);
    expectUnlocked(fake);
  });

  it('unlocks when the engine refuses the slot select and no anchor follows', async () => {
    const fake = fakePlayAlong();
    fake.unmap();
    fake.commands.metronomeSelectSlot.mockResolvedValueOnce(FAILED);
    locked(fake);
    expect(fake.store.getState().lock).toBeDefined();
    expect(fake.anchors()).toEqual([]);
    await settle();
    expectUnlocked(fake);
  });

  it('keeps the lock when an anchor started after a refused slot select', async () => {
    const fake = fakePlayAlong();
    fake.commands.metronomeSelectSlot.mockResolvedValueOnce(FAILED);
    locked(fake);
    expect(fake.anchors()).toHaveLength(1);
    await settle();
    expect(fake.store.getState().lock).toBeDefined();
  });

  it('stops the click alone when the engine refuses its start', async () => {
    const fake = fakePlayAlong({ sessions: [] });
    fake.commands.metronomeStart.mockResolvedValueOnce(FAILED);
    fake.store.getState().setBpm(BPM);
    fake.store.getState().startClick();
    expect(fake.store.getState().clickPlaying).toBe(true);
    await settle();
    expect(fake.store.getState().clickPlaying).toBe(false);
  });

  it('keeps the lock when a later anchor started before an older refusal lands', async () => {
    const fake = fakePlayAlong();
    let refuseFirst: (result: number) => void = () => undefined;
    fake.commands.metronomeAnchorExternal.mockReturnValueOnce(
      new Promise<number>((resolve) => {
        refuseFirst = resolve;
      }),
    );
    locked(fake);
    vi.advanceTimersByTime(REANCHOR_INTERVAL_MS);
    await settle();
    expect(fake.anchors().length).toBeGreaterThan(1);
    refuseFirst(FAILED);
    await settle();
    expect(fake.store.getState().lock).toBeDefined();
  });
});
