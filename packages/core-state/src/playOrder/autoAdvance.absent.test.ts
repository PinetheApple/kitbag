import { afterEach, describe, expect, it } from 'vitest';

import { ADVANCE_CAUSE, ADVANCE_OUTCOME } from '../stemPlayer/songEnd.ts';
import { ARRIVAL } from './autoAdvance.ts';
import {
  end,
  endingHarness,
  stopEndingHarnesses,
} from './autoAdvance.test-helper.ts';
import { HUM, NIGHT_BUS, TIN_ROOF } from './heard.test-helper.ts';
import { ADVANCE } from './order.ts';
import { SKIP, type SkippedSong } from './queuedSongText.ts';
import { REPEAT } from './repeat.ts';
import type { SkipResult } from './store.ts';

const PROMISES = 'Promises';
const SONGS_TOOL = 'Songs';
const skippedHum: SkippedSong = {
  reason: SKIP.absent,
  titles: [PROMISES],
  tools: [SONGS_TOOL],
  kinds: ['song'],
};
const absentSkip = () => skippedHum;
const pastHum: SkipResult = {
  advance: { kind: ADVANCE.stems, stemSetId: TIN_ROOF.id, setlistItemId: null },
  skipped: null,
  passedAbsent: [HUM],
};
const onlyHumLeft: SkipResult = { ...end, passedAbsent: [HUM] };
const pastHumTo = (stemSetId: number): SkipResult => ({
  ...pastHum,
  advance: { kind: ADVANCE.stems, stemSetId, setlistItemId: null },
});

afterEach(stopEndingHarnesses);

describe('auto-advance past a song whose tool is absent', () => {
  it('plays the next song and names the one it skipped', async () => {
    const h = endingHarness({ mode: REPEAT.off, steps: [pastHum], absentSkip });
    await h.happens(ADVANCE_CAUSE.ended);
    expect(h.opens).toHaveBeenCalledExactlyOnceWith(TIN_ROOF.id);
    expect(h.seen.at(-1)).toMatchObject({
      kind: ARRIVAL.playing,
      skipped: skippedHum,
    });
  });

  it('names it on a Next press too', async () => {
    const h = endingHarness({ mode: REPEAT.off, steps: [pastHum], absentSkip });
    await h.happens(ADVANCE_CAUSE.next);
    expect(h.seen.at(-1)).toMatchObject({ skipped: skippedHum });
  });

  it('stops and names it when nothing after it plays', async () => {
    const steps = [onlyHumLeft];
    const h = endingHarness({ mode: REPEAT.off, steps, absentSkip });
    await h.happens(ADVANCE_CAUSE.ended);
    expect(h.ending.stopAdvancing).toHaveBeenCalledTimes(1);
    expect(h.seen).toEqual([
      expect.objectContaining({ kind: ARRIVAL.gaveUp, skipped: skippedHum }),
    ]);
  });

  it('stops under Repeat all rather than playing the song again', async () => {
    const steps = [onlyHumLeft];
    const h = endingHarness({ mode: REPEAT.all, steps, absentSkip });
    await h.happens(ADVANCE_CAUSE.ended);
    expect(h.ending.replay).not.toHaveBeenCalled();
    expect(h.ending.stopAdvancing).toHaveBeenCalledTimes(1);
    expect(h.seen.at(-1)).toMatchObject({
      kind: ARRIVAL.gaveUp,
      skipped: skippedHum,
    });
  });

  it('says a song would not open rather than naming the absent one again', async () => {
    const h = endingHarness({
      mode: REPEAT.off,
      steps: [pastHumTo(NIGHT_BUS.id), pastHumTo(TIN_ROOF.id)],
      outcomes: [ADVANCE_OUTCOME.unplayable],
      absentSkip,
    });
    await h.happens(ADVANCE_CAUSE.ended);
    expect(h.seen.at(-1)).toMatchObject({
      kind: ARRIVAL.playing,
      song: TIN_ROOF,
      skipped: { reason: SKIP.unopened, kind: 'stems' },
    });
  });
});
