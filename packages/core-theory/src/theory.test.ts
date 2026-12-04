import { describe, expect, it } from 'vitest';

import {
  A4_MIDI,
  CHROMATIC_NAMES,
  DEGREES,
  degreeAbove,
  KEY_TONICS,
  keyName,
  KEYS,
  LETTER_PITCH_CLASSES,
  modulo,
  MODES,
  noteName,
  octaveOf,
  pitchClassOf as midiPitchClass,
  romanNumeral,
  scaleOf,
  SEMITONES_PER_OCTAVE,
  SHARP_NAMES,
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

describe('note names', () => {
  it('spell the chromatic scale as the pitch trainer draws it', () => {
    expect(CHROMATIC_NAMES).toEqual([
      'C',
      'C♯',
      'D',
      'E♭',
      'E',
      'F',
      'F♯',
      'G',
      'A♭',
      'A',
      'B♭',
      'B',
    ]);
  });

  it('spell every accidental as a sharp in the sharp list', () => {
    expect(SHARP_NAMES).toEqual([
      'C',
      'C♯',
      'D',
      'D♯',
      'E',
      'F',
      'F♯',
      'G',
      'G♯',
      'A',
      'A♯',
      'B',
    ]);
  });

  it('name a note in the spelling it is given', () => {
    expect(noteName(63, SHARP_NAMES)).toBe('D♯4');
    expect(noteName(63)).toBe('E♭4');
    expect(noteName(56.4, SHARP_NAMES)).toBe('G♯3');
    expect(noteName(61, KEY_TONICS.major)).toBe('D♭4');
  });

  it('name A4 as A4', () => {
    expect(noteName(A4_MIDI)).toBe('A4');
  });

  it('use scientific pitch notation with C4 = 60', () => {
    expect(noteName(60)).toBe('C4');
    expect(noteName(58)).toBe('B♭3');
    expect(noteName(61)).toBe('C♯4');
    expect(noteName(0)).toBe('C-1');
    expect(noteName(127)).toBe('G9');
  });

  it('round a fractional MIDI note to the nearest semitone', () => {
    expect(noteName(54.6)).toBe('G3');
    expect(noteName(55.4)).toBe('G3');
    expect(noteName(59.6)).toBe('C4');
  });

  it('count octaves from C, MIDI 0 in octave -1', () => {
    expect(octaveOf(0)).toBe(-1);
    expect(octaveOf(57)).toBe(3);
    expect(octaveOf(59)).toBe(3);
    expect(octaveOf(60)).toBe(4);
    expect(octaveOf(59.6)).toBe(4);
  });
});

describe('pitchClassOf', () => {
  it('wraps a note into its pitch class, rounding first', () => {
    expect(midiPitchClass(57)).toBe(9);
    expect(midiPitchClass(0)).toBe(0);
    expect(midiPitchClass(59.6)).toBe(0);
    expect(midiPitchClass(-1)).toBe(11);
  });
});

describe('the shared values', () => {
  it.each([
    ['CHROMATIC_NAMES', CHROMATIC_NAMES],
    ['SHARP_NAMES', SHARP_NAMES],
    ['MODES', MODES],
    ['KEY_TONICS.major', KEY_TONICS.major],
    ['KEY_TONICS.minor', KEY_TONICS.minor],
    ['KEYS', KEYS],
    ['DEGREES', DEGREES],
  ])('refuse a write to %s', (_name, list) => {
    expect(() => {
      (list as unknown[])[0] = 'X';
    }).toThrow(TypeError);
  });

  it.each([
    ['KEY_TONICS', KEY_TONICS],
    ['LETTER_PITCH_CLASSES', LETTER_PITCH_CLASSES],
    ['a key', KEYS[0]],
  ])('refuse a write to %s', (_name, record) => {
    expect(() => {
      (record as Record<string, unknown>).major = 'X';
    }).toThrow(TypeError);
  });
});

describe('romanNumeral', () => {
  it('names each degree in upper-case Roman numerals', () => {
    expect(DEGREES.map(romanNumeral)).toEqual([
      'I',
      'II',
      'III',
      'IV',
      'V',
      'VI',
      'VII',
    ]);
  });
});
