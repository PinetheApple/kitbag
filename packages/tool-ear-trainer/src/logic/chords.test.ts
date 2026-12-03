import { describe, expect, it } from 'vitest';

import { DEGREES } from '@kitbag/core-plugin-api';

import { chordName, chordQuality, chordToneNames } from './chords.ts';

const A_MAJOR = { tonic: 'A', mode: 'major' } as const;
const E_FLAT_MAJOR = { tonic: 'E♭', mode: 'major' } as const;
const C_MINOR = { tonic: 'C', mode: 'minor' } as const;

describe('diatonic chords', () => {
  it('names A major chords, 2 as Bm as drawn', () => {
    expect(DEGREES.map((d) => chordName(A_MAJOR, d))).toEqual([
      'A',
      'Bm',
      'C♯m',
      'D',
      'E',
      'F♯m',
      'G♯°',
    ]);
  });

  it('names natural minor chords', () => {
    expect(DEGREES.map((d) => chordName(C_MINOR, d))).toEqual([
      'Cm',
      'D°',
      'E♭',
      'Fm',
      'Gm',
      'A♭',
      'B♭',
    ]);
  });

  it('spells chord tones in the key', () => {
    expect(chordToneNames(E_FLAT_MAJOR, 5)).toEqual(['B♭', 'D', 'F']);
    expect(chordToneNames(E_FLAT_MAJOR, 2)).toEqual(['F', 'A♭', 'C']);
    expect(chordToneNames(A_MAJOR, 3)).toEqual(['C♯', 'E', 'G♯']);
    expect(chordToneNames(A_MAJOR, 7)).toEqual(['G♯', 'B', 'D']);
  });

  it('reads quality from the stacked thirds', () => {
    expect(chordQuality(A_MAJOR, 1)).toBe('major');
    expect(chordQuality(A_MAJOR, 6)).toBe('minor');
    expect(chordQuality(A_MAJOR, 7)).toBe('diminished');
  });
});
