import { describe, expect, it } from 'vitest';

import type { LibrarySongRow, LibraryStemSetRow } from '@kitbag/core-db';

import {
  absentSkipOf,
  absentSkipsText,
  installToPlayText,
  keptSongCount,
  SKIP,
  skippedText,
  skipsText,
} from './queuedSongText.ts';

const PROMISES = { kind: 'song', id: 7, title: 'Promises' } as LibrarySongRow;
const HOLY = { kind: 'song', id: 8, title: 'Holy Forever' } as LibrarySongRow;
const WAY_MAKER = {
  kind: 'stems',
  id: 9,
  title: 'Way Maker',
} as LibraryStemSetRow;
const library = {
  songs: new Map([
    [PROMISES.id, PROMISES],
    [HOLY.id, HOLY],
  ]),
  stems: new Map([[WAY_MAKER.id, WAY_MAKER]]),
};
const absent = [
  { kind: 'song', tool: 'Songs' },
  { kind: 'stems', tool: 'Stem songs' },
] as const;
const promises = { kind: 'song', id: PROMISES.id } as const;
const holy = { kind: 'song', id: HOLY.id } as const;
const wayMaker = { kind: 'stems', id: WAY_MAKER.id } as const;
const textOf = (skipped: ReturnType<typeof absentSkipOf>) =>
  skipped === null ? null : skippedText(skipped);

describe('the words for songs whose tool is absent', () => {
  it('names the song and its tool when skipping it', () => {
    const skipped = absentSkipOf([promises], library, absent);
    expect(skipped).toEqual({
      reason: SKIP.absent,
      titles: ['Promises'],
      tools: ['Songs'],
      kinds: ['song'],
    });
    expect(textOf(skipped)).toBe('Skipped Promises: Songs is not installed');
  });

  it('names every song skipped in one go', () => {
    expect(textOf(absentSkipOf([promises, holy], library, absent))).toBe(
      'Skipped Promises and Holy Forever: Songs is not installed',
    );
  });

  it('names both tools when songs of each were skipped', () => {
    expect(textOf(absentSkipOf([promises, wayMaker], library, absent))).toBe(
      'Skipped Promises and Way Maker: Songs and Stem songs are not installed',
    );
  });

  it('lists each absent kind once', () => {
    expect(
      absentSkipOf([promises, holy, wayMaker], library, absent),
    ).toMatchObject({ kinds: ['song', 'stems'] });
  });

  it('says both tools are not installed in one hint', () => {
    expect(absentSkipsText(['Songs', 'Stem songs'])).toBe(
      'Songs and Stem songs are not installed, so their songs are skipped when they come up.',
    );
  });

  it('is nothing for songs whose tool is installed', () => {
    expect(absentSkipOf([promises], library, [absent[1]])).toBeNull();
    expect(absentSkipOf([], library, absent)).toBeNull();
  });

  it('says what Up next skips and what a row needs', () => {
    expect(skipsText('Promises')).toBe('Skips Promises');
    expect(installToPlayText('Songs')).toBe('Install Songs to play');
  });
});

describe('the songs kept for a tool that is not installed', () => {
  it('counts the library songs of that kind', () => {
    expect(keptSongCount(library, 'song')).toBe(2);
    expect(keptSongCount(library, 'stems')).toBe(1);
  });
});
