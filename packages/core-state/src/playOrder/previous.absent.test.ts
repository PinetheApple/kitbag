import { describe, expect, it } from 'vitest';

import { HUM, NIGHT_BUS, plain, TIN_ROOF } from './heard.test-helper.ts';
import type { OnStage } from './order.ts';
import { BACK, backOf } from './previous.ts';

const alone: OnStage = { setlistId: null, entries: [], skipped: [] };

describe('going back with a tool not installed', () => {
  it('passes over a heard song whose tool is absent and names it', () => {
    const back = backOf({
      heard: [plain(TIN_ROOF), plain(HUM), plain(NIGHT_BUS)],
      current: plain(NIGHT_BUS),
      stage: alone,
      cursor: null,
      absent: ['song'],
    });
    expect(back).toMatchObject({
      kind: BACK.song,
      song: TIN_ROOF,
      passed: HUM,
    });
  });

  it('has nowhere to go when only absent songs were heard before', () => {
    const back = backOf({
      heard: [plain(HUM), plain(NIGHT_BUS)],
      current: plain(NIGHT_BUS),
      stage: alone,
      cursor: null,
      absent: ['song'],
    });
    expect(back).toBeNull();
  });

  it('names nothing when the song before can play', () => {
    const back = backOf({
      heard: [plain(TIN_ROOF), plain(NIGHT_BUS)],
      current: plain(NIGHT_BUS),
      stage: alone,
      cursor: null,
      absent: ['song'],
    });
    expect(back).not.toHaveProperty('passed');
  });
});
