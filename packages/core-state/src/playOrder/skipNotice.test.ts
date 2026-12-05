import { describe, expect, it } from 'vitest';

import { ARRIVAL, type ArrivalEvent } from './autoAdvance.ts';
import { SKIP, SKIPPED_SONG, type SkippedSong } from './queuedSongText.ts';
import { skipNoticeOf } from './skipNotice.ts';

const PROMISES: SkippedSong = {
  reason: SKIP.absent,
  titles: ['Promises'],
  tools: ['Songs'],
  kinds: ['song'],
};
const WAY_MAKER = { kind: 'stems', id: 9 } as const;
const playing = (skipped: SkippedSong | null): ArrivalEvent => ({
  kind: ARRIVAL.playing,
  song: WAY_MAKER,
  place: null,
  skipped,
  inApp: false,
});
const gaveUp = (skipped: SkippedSong): ArrivalEvent => ({
  kind: ARRIVAL.gaveUp,
  skipped,
});

describe('the snackbar after songs were skipped', () => {
  it('names the absent song and the kind whose tool page OPEN shows', () => {
    expect(skipNoticeOf(playing(PROMISES), false)).toEqual({
      message: 'Skipped Promises: Songs is not installed',
      absentKind: 'song',
    });
  });

  it('names the absent song when playback stops with Repeat off', () => {
    expect(skipNoticeOf(gaveUp(PROMISES), false)?.message).toBe(
      'Skipped Promises: Songs is not installed',
    );
  });

  it('says why Repeat all stopped when only absent songs are left', () => {
    expect(skipNoticeOf(gaveUp(PROMISES), true)).toEqual({
      message:
        'Songs is not installed, so its songs are skipped when they come up.',
      absentKind: 'song',
    });
  });

  it('opens the tool of the first song skipped when both tools are absent', () => {
    const both: SkippedSong = {
      reason: SKIP.absent,
      titles: ['Way Maker', 'Promises'],
      tools: ['Stem songs', 'Songs'],
      kinds: ['stems', 'song'],
    };
    expect(skipNoticeOf(playing(both), false)?.absentKind).toBe('stems');
  });

  it('offers no tool page for a deleted song', () => {
    expect(
      skipNoticeOf(gaveUp({ reason: SKIP.deleted, kind: 'song' }), true),
    ).toEqual({ message: SKIPPED_SONG, absentKind: null });
  });

  it('says nothing when no song was skipped', () => {
    expect(skipNoticeOf(playing(null), false)).toBeNull();
    expect(
      skipNoticeOf({ kind: ARRIVAL.arriving, song: WAY_MAKER }, false),
    ).toBeNull();
  });
});
