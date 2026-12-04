import {
  degreeAbove,
  modulo,
  semitonesAbove,
  SEMITONES_PER_OCTAVE,
  spellDegree,
  type Degree,
  type Key,
} from '@kitbag/core-theory';

export const CHORD_QUALITIES = ['major', 'minor', 'diminished'] as const;
export type ChordQuality = (typeof CHORD_QUALITIES)[number];

const THIRD_STEPS = 2;
const FIFTH_STEPS = 4;
const CHORD_STEPS = [0, THIRD_STEPS, FIFTH_STEPS] as const;

const QUALITY_BY_SHAPE: Readonly<Record<string, ChordQuality>> = {
  '4 7': 'major',
  '3 7': 'minor',
  '3 6': 'diminished',
};
const CHORD_SUFFIX: Readonly<Record<ChordQuality, string>> = {
  major: '',
  minor: 'm',
  diminished: '°',
};

function semitonesFromRoot(key: Key, root: Degree, steps: number): number {
  const tone = semitonesAbove(key, degreeAbove(root, steps));
  return modulo(tone - semitonesAbove(key, root), SEMITONES_PER_OCTAVE);
}

export function chordDegrees(root: Degree): readonly Degree[] {
  return CHORD_STEPS.map((steps) => degreeAbove(root, steps));
}

export function tonesInScale(
  key: Key,
  root: Degree,
  quality: ChordQuality | null,
): readonly Degree[] {
  if (quality === null || chordQuality(key, root) === quality) {
    return chordDegrees(root);
  }
  return [root, degreeAbove(root, FIFTH_STEPS)];
}

export function chordToneNames(key: Key, root: Degree): readonly string[] {
  return chordDegrees(root).map((degree) => spellDegree(key, degree));
}

export function chordQuality(key: Key, root: Degree): ChordQuality {
  const third = semitonesFromRoot(key, root, THIRD_STEPS);
  const fifth = semitonesFromRoot(key, root, FIFTH_STEPS);
  const shape = `${String(third)} ${String(fifth)}`;
  const quality = QUALITY_BY_SHAPE[shape];
  if (quality === undefined) throw new Error(`No triad quality for ${shape}`);
  return quality;
}

export function chordName(key: Key, root: Degree): string {
  return `${spellDegree(key, root)}${CHORD_SUFFIX[chordQuality(key, root)]}`;
}
