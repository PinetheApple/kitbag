export const MODES = Object.freeze(['major', 'minor'] as const);
export type Mode = (typeof MODES)[number];

export const KEY_TONICS = Object.freeze({
  major: Object.freeze([
    'C',
    'D♭',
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
  ] as const),
  minor: Object.freeze([
    'C',
    'C♯',
    'D',
    'E♭',
    'E',
    'F',
    'F♯',
    'G',
    'G♯',
    'A',
    'B♭',
    'B',
  ] as const),
}) satisfies Readonly<Record<Mode, readonly string[]>>;
export type KeyTonic = (typeof KEY_TONICS)[Mode][number];

export type Key = {
  readonly [M in Mode]: {
    readonly tonic: (typeof KEY_TONICS)[M][number];
    readonly mode: M;
  };
}[Mode];

export const KEYS: readonly Key[] = Object.freeze([
  ...KEY_TONICS.major.map((tonic) =>
    Object.freeze({ tonic, mode: 'major' as const }),
  ),
  ...KEY_TONICS.minor.map((tonic) =>
    Object.freeze({ tonic, mode: 'minor' as const }),
  ),
]);

const MAJOR_STEPS = { 1: 0, 2: 2, 3: 4, 4: 5, 5: 7, 6: 9, 7: 11 } as const;
const MINOR_STEPS = { 1: 0, 2: 2, 3: 3, 4: 5, 5: 7, 6: 8, 7: 10 } as const;
export type Degree = keyof typeof MAJOR_STEPS;

const SCALE_STEPS: Readonly<Record<Mode, Readonly<Record<Degree, number>>>> = {
  major: MAJOR_STEPS,
  minor: MINOR_STEPS,
};

export const DEGREES: readonly Degree[] = Object.freeze(
  Object.keys(MAJOR_STEPS).map((degree) => Number(degree) as Degree),
);

export const SEMITONES_PER_OCTAVE = 12;
const LETTERS = ['C', 'D', 'E', 'F', 'G', 'A', 'B'] as const;
export type Letter = (typeof LETTERS)[number];
export const LETTER_PITCH_CLASSES: Readonly<Record<Letter, number>> =
  Object.freeze({
    C: 0,
    D: 2,
    E: 4,
    F: 5,
    G: 7,
    A: 9,
    B: 11,
  });
const ACCIDENTALS: Readonly<Record<number, string>> = {
  [-1]: '♭',
  0: '',
  1: '♯',
};
const HALF_OCTAVE = SEMITONES_PER_OCTAVE / 2;

export function modulo(value: number, divisor: number): number {
  'worklet';
  return ((value % divisor) + divisor) % divisor;
}

export const CHROMATIC_NAMES = Object.freeze([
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
] as const);
export type ChromaticName = (typeof CHROMATIC_NAMES)[number];

export const SHARP_NAMES = Object.freeze([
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
] as const);
export type NoteSpelling =
  typeof CHROMATIC_NAMES | typeof SHARP_NAMES | (typeof KEY_TONICS)['major'];

export const A4_MIDI = 69;
export const OCTAVE_OF_MIDI_ZERO = -1;

export function octaveOf(midi: number): number {
  'worklet';
  return (
    Math.floor(Math.round(midi) / SEMITONES_PER_OCTAVE) + OCTAVE_OF_MIDI_ZERO
  );
}

export function pitchClassOf(midi: number): number {
  'worklet';
  return modulo(Math.round(midi), SEMITONES_PER_OCTAVE);
}

// No default parameter: a worklet evaluates defaults before it unpacks its closure.
export function noteName(midi: number, names?: NoteSpelling): string {
  'worklet';
  const spelling = names ?? CHROMATIC_NAMES;
  return `${spelling[pitchClassOf(midi)] ?? ''}${String(octaveOf(midi))}`;
}

function signedSemitones(semitones: number): number {
  return modulo(semitones + HALF_OCTAVE, SEMITONES_PER_OCTAVE) - HALF_OCTAVE;
}

function degreeAt(index: number): Degree {
  const degree = DEGREES[modulo(index, DEGREES.length)];
  if (degree === undefined) throw new Error(`No degree at ${String(index)}`);
  return degree;
}

export function degreeAbove(degree: Degree, steps: number): Degree {
  return degreeAt(degree - 1 + steps);
}

export function semitonesAbove(key: Key, degree: Degree): number {
  return SCALE_STEPS[key.mode][degree];
}

function letterIndexOf(tonic: KeyTonic): number {
  return LETTERS.findIndex((letter) => tonic.startsWith(letter));
}

function tonicPitchClass(key: Key): number {
  const tonics: readonly KeyTonic[] = KEY_TONICS[key.mode];
  return tonics.indexOf(key.tonic);
}

export function keyName(key: Key): string {
  return `${key.tonic} ${key.mode}`;
}

export function spellDegree(key: Key, degree: Degree): string {
  const letter =
    LETTERS[modulo(letterIndexOf(key.tonic) + degree - 1, LETTERS.length)];
  if (letter === undefined) throw new Error(`Not a tonic: ${key.tonic}`);
  const pitchClass = tonicPitchClass(key) + semitonesAbove(key, degree);
  const accidental =
    ACCIDENTALS[signedSemitones(pitchClass - LETTER_PITCH_CLASSES[letter])];
  if (accidental === undefined) {
    throw new Error(
      `No single-accidental name for ${String(degree)} in ${keyName(key)}`,
    );
  }
  return `${letter}${accidental}`;
}

const ROMAN_NUMERALS: Readonly<Record<Degree, string>> = {
  1: 'I',
  2: 'II',
  3: 'III',
  4: 'IV',
  5: 'V',
  6: 'VI',
  7: 'VII',
};

export function romanNumeral(degree: Degree): string {
  return ROMAN_NUMERALS[degree];
}

export function scaleOf(key: Key): readonly string[] {
  return DEGREES.map((degree) => spellDegree(key, degree));
}
