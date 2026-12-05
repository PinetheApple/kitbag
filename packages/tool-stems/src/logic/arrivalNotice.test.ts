import {
  ARRIVAL,
  SKIP,
  SKIPPED_SONG,
  SKIPPED_STEM_SONG,
  SKIPPED_UNOPENED_SONG,
  SKIPPED_UNOPENED_STEM_SONG,
  type Arrival,
} from '@kitbag/core-state';
import { describe, expect, it } from 'vitest';

import { arrivalNotice } from './arrivalNotice.ts';

const NIGHT_BUS = 8;
const HUM = 8;
const library = {
  stems: new Map([[NIGHT_BUS, { title: 'Night Bus' }]]),
  songs: new Map([[HUM, { title: 'Hum' }]]),
} as never;
const SERIAL = 1;

const playing: Arrival = {
  kind: ARRIVAL.playing,
  serial: SERIAL,
  song: { kind: 'stems', id: NIGHT_BUS },
  place: { number: 3, of: 5 },
  skipped: null,
  inApp: false,
};

describe('what the player says after an advance', () => {
  it('names the song and its place once it plays', () => {
    expect(arrivalNotice(playing, library, false)?.message).toBe(
      'Playing Night Bus · 3 of 5',
    );
  });

  it('names a queued single song once it plays', () => {
    expect(
      arrivalNotice(
        { ...playing, song: { kind: 'song', id: HUM }, place: null },
        library,
        false,
      )?.message,
    ).toBe('Playing Hum');
  });

  it('says nothing about a song the in-app Next played', () => {
    expect(
      arrivalNotice({ ...playing, inApp: true }, library, false),
    ).toBeNull();
  });

  it('still says a skip that an in-app Next caused', () => {
    expect(
      arrivalNotice(
        {
          ...playing,
          inApp: true,
          skipped: { reason: SKIP.deleted, kind: 'stems' },
        },
        library,
        false,
      )?.message,
    ).toBe(SKIPPED_STEM_SONG);
  });

  it('says nothing while the song is still opening', () => {
    expect(
      arrivalNotice(
        {
          kind: ARRIVAL.arriving,
          serial: SERIAL,
          song: { kind: 'stems', id: NIGHT_BUS },
        },
        library,
        false,
      ),
    ).toBeNull();
  });

  it('says it skipped a deleted song when nothing plays', () => {
    expect(
      arrivalNotice(
        {
          kind: ARRIVAL.gaveUp,
          serial: SERIAL,
          skipped: { reason: SKIP.deleted, kind: 'stems' },
        },
        library,
        false,
      )?.message,
    ).toBe(SKIPPED_STEM_SONG);
  });

  it('names a skipped single song as a song, not a stem song', () => {
    expect(
      arrivalNotice(
        {
          kind: ARRIVAL.gaveUp,
          serial: SERIAL,
          skipped: { reason: SKIP.deleted, kind: 'song' },
        },
        library,
        false,
      )?.message,
    ).toBe(SKIPPED_SONG);
    expect(
      arrivalNotice(
        { ...playing, skipped: { reason: SKIP.unopened, kind: 'song' } },
        library,
        false,
      )?.message,
    ).toBe(SKIPPED_UNOPENED_SONG);
  });

  it('says it skipped an unopened song once a later one plays', () => {
    expect(
      arrivalNotice(
        {
          kind: ARRIVAL.playing,
          serial: SERIAL,
          song: { kind: 'stems', id: NIGHT_BUS },
          place: null,
          skipped: { reason: SKIP.unopened, kind: 'stems' },
          inApp: false,
        },
        library,
        false,
      )?.message,
    ).toBe(SKIPPED_UNOPENED_STEM_SONG);
  });

  it('offers the tool page of an absent song it skipped', () => {
    const skipped = {
      reason: SKIP.absent,
      titles: ['Promises'],
      tools: ['Songs'],
      kinds: ['song'],
    } as const;
    expect(arrivalNotice({ ...playing, skipped }, library, false)).toEqual({
      message: 'Skipped Promises: Songs is not installed',
      absentKind: 'song',
    });
    expect(
      arrivalNotice(
        { kind: ARRIVAL.gaveUp, serial: SERIAL, skipped },
        library,
        true,
      )?.message,
    ).toBe(
      'Songs is not installed, so its songs are skipped when they come up.',
    );
  });

  it('offers no tool page for a song it plays', () => {
    expect(arrivalNotice(playing, library, false)?.absentKind).toBeNull();
  });
});
