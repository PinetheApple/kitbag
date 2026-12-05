import { describe, expect, it } from 'vitest';

import type { LibrarySongRow, LibraryStemSetRow } from '@kitbag/core-db';

import {
  absentSkipOf,
  installToPlayText,
  SKIP,
  skippedText,
  skipsText,
} from './queuedSongText.ts';

const PROMISES = { kind: 'song', id: 7, title: 'Promises' } as LibrarySongRow;
const WAY_MAKER = {
  kind: 'stems',
  id: 9,
  title: 'Way Maker',
} as LibraryStemSetRow;
const library = {
  songs: new Map([[PROMISES.id, PROMISES]]),
  stems: new Map([[WAY_MAKER.id, WAY_MAKER]]),
};
const absent = [
  { kind: 'song', tool: 'Songs' },
  { kind: 'stems', tool: 'Stem songs' },
] as const;

describe('the words for a song whose tool is absent', () => {
  it('names the song and its tool when skipping it', () => {
    const skipped = absentSkipOf(
      { kind: 'song', id: PROMISES.id },
      library,
      absent,
    );
    expect(skipped).toEqual({
      reason: SKIP.absent,
      kind: 'song',
      title: 'Promises',
      tool: 'Songs',
    });
    expect(skipped === null ? null : skippedText(skipped)).toBe(
      'Skipped Promises: Songs is not installed',
    );
  });

  it('names a stem song after Stem songs', () => {
    const skipped = absentSkipOf(
      { kind: 'stems', id: WAY_MAKER.id },
      library,
      absent,
    );
    expect(skipped === null ? null : skippedText(skipped)).toBe(
      'Skipped Way Maker: Stem songs is not installed',
    );
  });

  it('is nothing for a song whose tool is installed', () => {
    expect(
      absentSkipOf({ kind: 'song', id: PROMISES.id }, library, [absent[1]]),
    ).toBeNull();
  });

  it('says what Up next skips and what a row needs', () => {
    expect(skipsText('Promises')).toBe('Skips Promises');
    expect(installToPlayText('Songs')).toBe('Install Songs to play');
  });
});
