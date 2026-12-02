import { describe, expect, it } from 'vitest';

import {
  DEGREES,
  degreeAbove,
  KEY_TONICS,
  keyName,
  KEYS,
  LETTER_PITCH_CLASSES,
  modulo,
  MODES,
  scaleOf,
  SEMITONES_PER_OCTAVE,
  semitonesAbove,
  spellDegree,
} from './theory.ts';

const ORACLE_STEPS = {
  major: [0, 2, 4, 5, 7, 9, 11],
  minor: [0, 2, 3, 5, 7, 8, 10],
};
const ORACLE_LETTER_PC: Record<string, number> = {
  C: 0,
  D: 2,
  E: 4,
  F: 5,
  G: 7,
  A: 9,
  B: 11,
};
const ORACLE_OCTAVE = 12;
const ORACLE_ACCIDENTAL: Record<string, number> = { '': 0, '♯': 1, '♭': -1 };

function pitchClassOf(name: string): number {
  const pc =
    (ORACLE_LETTER_PC[name[0] ?? ''] ?? NaN) +
    (ORACLE_ACCIDENTAL[name.slice(1)] ?? NaN);
  return ((pc % ORACLE_OCTAVE) + ORACLE_OCTAVE) % ORACLE_OCTAVE;
}

const ORACLE_KEY_COUNT = 24;
const ORACLE_TONICS = {
  major: ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'],
  minor: ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'B♭', 'B'],
};

describe('scaleOf', () => {
  it('spells A major as the design draws the pad', () => {
    expect(scaleOf({ tonic: 'A', mode: 'major' })).toEqual([
      'A',
      'B',
      'C♯',
      'D',
      'E',
      'F♯',
      'G♯',
    ]);
  });

  it('spells flat keys with flats, never sharps', () => {
    expect(scaleOf({ tonic: 'E♭', mode: 'major' })).toEqual([
      'E♭',
      'F',
      'G',
      'A♭',
      'B♭',
      'C',
      'D',
    ]);
    expect(scaleOf({ tonic: 'F', mode: 'major' })).toEqual([
      'F',
      'G',
      'A',
      'B♭',
      'C',
      'D',
      'E',
    ]);
    expect(scaleOf({ tonic: 'C', mode: 'minor' })).toEqual([
      'C',
      'D',
      'E♭',
      'F',
      'G',
      'A♭',
      'B♭',
    ]);
  });

  it('uses C♭ and E♯ where the letter demands it', () => {
    expect(scaleOf({ tonic: 'E♭', mode: 'minor' })).toEqual([
      'E♭',
      'F',
      'G♭',
      'A♭',
      'B♭',
      'C♭',
      'D♭',
    ]);
    expect(scaleOf({ tonic: 'F♯', mode: 'major' })).toEqual([
      'F♯',
      'G♯',
      'A♯',
      'B',
      'C♯',
      'D♯',
      'E♯',
    ]);
  });

  it('spells D♭ major with flats and G♯ minor with sharps', () => {
    expect(scaleOf({ tonic: 'D♭', mode: 'major' })).toEqual([
      'D♭',
      'E♭',
      'F',
      'G♭',
      'A♭',
      'B♭',
      'C',
    ]);
    expect(scaleOf({ tonic: 'G♯', mode: 'minor' })).toEqual([
      'G♯',
      'A♯',
      'B',
      'C♯',
      'D♯',
      'E',
      'F♯',
    ]);
  });

  it.each(KEYS)(
    'names $tonic $mode with seven letters at the right pitches',
    (key) => {
      const names = scaleOf(key);
      expect(new Set(names.map((n) => n[0])).size).toBe(7);
      const tonicPc = pitchClassOf(key.tonic);
      expect(names.map(pitchClassOf)).toEqual(
        ORACLE_STEPS[key.mode].map((step) => (tonicPc + step) % ORACLE_OCTAVE),
      );
    },
  );

  it('never mixes sharps and flats in one key', () => {
    for (const key of KEYS) {
      const text = scaleOf(key).join('');
      expect(text.includes('♯') && text.includes('♭')).toBe(false);
    }
  });
});

describe('semitonesAbove', () => {
  it('follows the major and natural minor steps', () => {
    for (const degree of DEGREES) {
      expect(semitonesAbove({ tonic: 'D', mode: 'major' }, degree)).toBe(
        ORACLE_STEPS.major[degree - 1],
      );
      expect(semitonesAbove({ tonic: 'D', mode: 'minor' }, degree)).toBe(
        ORACLE_STEPS.minor[degree - 1],
      );
    }
  });

  it('spells degree 5 of A major as E', () => {
    expect(spellDegree({ tonic: 'A', mode: 'major' }, 5)).toBe('E');
  });
});

describe('the shared primitives', () => {
  it('count twelve semitones to the octave', () => {
    expect(SEMITONES_PER_OCTAVE).toBe(ORACLE_OCTAVE);
  });

  it('place each letter at its natural pitch class', () => {
    expect(LETTER_PITCH_CLASSES).toEqual(ORACLE_LETTER_PC);
  });

  it('spell each tonic with the fewest accidentals for its mode', () => {
    expect(KEY_TONICS).toEqual(ORACLE_TONICS);
  });

  it.each(MODES)('list one %s tonic per pitch class, rising from C', (mode) => {
    expect(KEY_TONICS[mode].map(pitchClassOf)).toEqual(
      Array.from({ length: ORACLE_OCTAVE }, (_, pitchClass) => pitchClass),
    );
  });

  it('list every key of every mode once', () => {
    expect(KEYS).toHaveLength(ORACLE_KEY_COUNT);
    expect(new Set(KEYS.map(keyName)).size).toBe(ORACLE_KEY_COUNT);
  });

  it('wrap a negative value into the divisor range', () => {
    expect(modulo(-1, SEMITONES_PER_OCTAVE)).toBe(ORACLE_OCTAVE - 1);
  });

  it('wrap a degree past the seventh back to the first', () => {
    expect(degreeAbove(7, 1)).toBe(1);
  });

  it('name a key by tonic and mode', () => {
    expect(keyName({ tonic: 'B♭', mode: 'minor' })).toBe('B♭ minor');
  });
});
