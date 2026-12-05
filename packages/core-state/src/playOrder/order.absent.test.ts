import type { PlayQueueEntry } from '@kitbag/core-db';
import { describe, expect, it } from 'vitest';

import { ENTRY_KIND, type SetlistEntry } from '../library/snapshot.ts';
import { firstPlayable } from './absent.ts';
import { cardOrderOf } from './cardOrder.ts';
import {
  absentAhead,
  cursorAt,
  passedAbsent,
  entriesAfter,
  setlistWraps,
  UP_NEXT_SOURCE,
  upNext,
  type OnStage,
  type PlayOrder,
} from './order.ts';

const SETLIST_ID = 5;
const STEM_SET = 11;
const SONG_ID = 41;
const LATER_STEM_SET = 12;
const OTHER_SONG_ID = 42;

const queuedStems = (stemSetId: number, position: number): PlayQueueEntry => ({
  id: 100 + position,
  stemSetId,
  songId: null,
  position,
});
const queuedSong = (songId: number, position: number): PlayQueueEntry => ({
  id: 100 + position,
  stemSetId: null,
  songId,
  position,
});
const stem = (itemId: number, stemSetId: number) =>
  ({
    kind: ENTRY_KIND.stem,
    item: { id: itemId },
    stemSetId,
  }) as unknown as SetlistEntry;
const metronome = (itemId: number) =>
  ({
    kind: ENTRY_KIND.preset,
    item: { id: itemId },
    preset: { id: itemId, name: 'Count-in' },
  }) as unknown as SetlistEntry;

const gig: OnStage = {
  setlistId: SETLIST_ID,
  entries: [
    metronome(1),
    stem(2, STEM_SET),
    metronome(3),
    stem(4, LATER_STEM_SET),
  ],
  skipped: [],
};
const alone: OnStage = { setlistId: null, entries: [], skipped: [] };
const stemsGone = ['stems'] as const;
const songsGone = ['song'] as const;

describe('up next with a tool not installed', () => {
  it('passes over a queued song whose tool is absent, keeping it queued', () => {
    const order: PlayOrder = {
      queue: [queuedSong(SONG_ID, 0), queuedStems(STEM_SET, 1)],
      stage: alone,
      cursor: null,
      absent: songsGone,
    };
    expect(upNext(order)).toEqual({
      source: UP_NEXT_SOURCE.queue,
      song: { kind: 'stems', id: STEM_SET },
    });
    expect(absentAhead(order)).toEqual({ kind: 'song', id: SONG_ID });
  });

  it('passes over an absent stem entry to the metronome song after it', () => {
    const order: PlayOrder = {
      queue: [],
      stage: gig,
      cursor: cursorAt(gig, 1),
      absent: stemsGone,
    };
    expect(upNext(order)).toEqual({
      source: UP_NEXT_SOURCE.setlist,
      entry: gig.entries[2],
    });
    expect(absentAhead(order)).toEqual({ kind: 'stems', id: STEM_SET });
  });

  it('still lists the absent entries in the rest of the setlist', () => {
    expect(entriesAfter(gig, cursorAt(gig, 1))).toEqual(gig.entries.slice(1));
  });

  it('is nothing when only absent songs are left', () => {
    const order: PlayOrder = {
      queue: [queuedStems(STEM_SET, 0)],
      stage: gig,
      cursor: cursorAt(gig, 3),
      absent: stemsGone,
    };
    expect(upNext(order)).toBeUndefined();
    expect(absentAhead(order)).toEqual({ kind: 'stems', id: STEM_SET });
    expect(cardOrderOf(order, false).next).toBe(false);
  });

  it('names every absent song passed over in one go, Up next naming the first', () => {
    const order: PlayOrder = {
      queue: [
        queuedSong(SONG_ID, 0),
        queuedSong(OTHER_SONG_ID, 1),
        queuedStems(STEM_SET, 2),
      ],
      stage: alone,
      cursor: null,
      absent: songsGone,
    };
    expect(passedAbsent(order)).toEqual([
      { kind: 'song', id: SONG_ID },
      { kind: 'song', id: OTHER_SONG_ID },
    ]);
    expect(absentAhead(order)).toEqual({ kind: 'song', id: SONG_ID });
  });

  it('carries on into the setlist when every queued song is absent', () => {
    const order: PlayOrder = {
      queue: [queuedSong(SONG_ID, 0)],
      stage: gig,
      cursor: cursorAt(gig, 1),
      absent: ['song', 'stems'],
    };
    expect(passedAbsent(order)).toEqual([
      { kind: 'song', id: SONG_ID },
      { kind: 'stems', id: STEM_SET },
    ]);
  });

  it('names nothing passed over when the next song plays', () => {
    const order: PlayOrder = {
      queue: [queuedStems(STEM_SET, 0)],
      stage: alone,
      cursor: null,
      absent: songsGone,
    };
    expect(absentAhead(order)).toBeNull();
  });
});

describe('Repeat all with a tool not installed', () => {
  const round = { all: true, played: [], restarted: false };

  it('does not wrap a setlist whose only songs are absent', () => {
    const stemsOnly: OnStage = { ...gig, entries: [stem(2, STEM_SET)] };
    expect(setlistWraps(stemsOnly, stemsGone)).toBe(false);
    expect(
      upNext({
        queue: [],
        stage: stemsOnly,
        cursor: cursorAt(stemsOnly, 2),
        round,
        absent: stemsGone,
      }),
    ).toBeUndefined();
  });

  it('brings back only the played songs that can still play', () => {
    const played = [
      { kind: 'song', id: SONG_ID },
      { kind: 'stems', id: STEM_SET },
    ] as const;
    expect(
      upNext({
        queue: [],
        stage: alone,
        cursor: null,
        round: { ...round, played },
        absent: songsGone,
      }),
    ).toEqual({ source: UP_NEXT_SOURCE.queue, song: played[1] });
  });

  it('drops absent played songs from the wrap without naming them', () => {
    const played = [
      { kind: 'song', id: SONG_ID },
      { kind: 'stems', id: STEM_SET },
    ] as const;
    expect(
      passedAbsent({
        queue: [],
        stage: alone,
        cursor: null,
        round: { ...round, played },
        absent: songsGone,
      }),
    ).toEqual([]);
  });
});

describe('the first song Play queue starts', () => {
  it('is the first queued song whose tool is installed', () => {
    const songs = [
      { kind: 'song', id: SONG_ID },
      { kind: 'stems', id: STEM_SET },
    ] as const;
    expect(firstPlayable(songs, songsGone)).toEqual(songs[1]);
    expect(firstPlayable(songs, [])).toEqual(songs[0]);
    expect(firstPlayable([songs[0]], songsGone)).toBeUndefined();
  });
});
