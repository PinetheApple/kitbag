import type { QueuedSong } from '@kitbag/core-db';
import { describe, expect, it } from 'vitest';

import { ENTRY_KIND, type SetlistEntry } from '../library/snapshot.ts';

import { HUM, NIGHT_BUS, plain, TIN_ROOF } from './heard.test-helper.ts';
import type { OnStage } from './order.ts';
import { BACK, backOf } from './previous.ts';

const alone: OnStage = { setlistId: null, entries: [], skipped: [] };
const SETLIST_ID = 5;
const DRONE: QueuedSong = { kind: 'song', id: 43 };
const OTHER_STEMS: QueuedSong = { kind: 'stems', id: 23 };
const stemEntry = (itemId: number, stemSetId: number) =>
  ({
    kind: ENTRY_KIND.stem,
    item: { id: itemId },
    stemSetId,
  }) as unknown as SetlistEntry;
const metronomeEntry = (itemId: number) =>
  ({
    kind: ENTRY_KIND.preset,
    item: { id: itemId },
    preset: { id: itemId, name: 'Count-in' },
  }) as unknown as SetlistEntry;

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
      passed: [HUM],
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

  it('falls back past an absent setlist entry to the one before it', () => {
    const entries = [
      metronomeEntry(1),
      stemEntry(2, TIN_ROOF.id),
      stemEntry(3, NIGHT_BUS.id),
    ];
    const back = backOf({
      heard: [],
      current: { song: NIGHT_BUS, setlistItemId: 3 },
      stage: { setlistId: SETLIST_ID, entries, skipped: [] },
      cursor: { setlistId: SETLIST_ID, itemId: 3, index: 2 },
      absent: ['stems'],
    });
    expect(back).toMatchObject({
      kind: BACK.setlist,
      entry: entries[0],
      passed: [TIN_ROOF],
    });
  });

  it('names every heard song it passes over, nearest first', () => {
    const back = backOf({
      heard: [plain(TIN_ROOF), plain(HUM), plain(DRONE), plain(NIGHT_BUS)],
      current: plain(NIGHT_BUS),
      stage: alone,
      cursor: null,
      absent: ['song'],
    });
    expect(back).toMatchObject({ song: TIN_ROOF, passed: [DRONE, HUM] });
  });

  it('names every setlist entry it falls back past, nearest first', () => {
    const entries = [
      metronomeEntry(1),
      stemEntry(2, TIN_ROOF.id),
      stemEntry(3, OTHER_STEMS.id),
      stemEntry(4, NIGHT_BUS.id),
    ];
    const back = backOf({
      heard: [],
      current: { song: NIGHT_BUS, setlistItemId: 4 },
      stage: { setlistId: SETLIST_ID, entries, skipped: [] },
      cursor: { setlistId: SETLIST_ID, itemId: 4, index: 3 },
      absent: ['stems'],
    });
    expect(back).toMatchObject({
      kind: BACK.setlist,
      entry: entries[0],
      passed: [OTHER_STEMS, TIN_ROOF],
    });
  });
});
