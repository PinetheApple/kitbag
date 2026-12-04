import { semitonesAbove, type Degree, type Key } from '@kitbag/core-theory';

import { chordQuality, type ChordQuality } from './chords.ts';
import type { QuestionKind } from './settings.ts';

export interface Playback {
  readonly interval: number;
  readonly chord: ChordQuality | null;
}

export const TONIC: Degree = 1;
const SUBDOMINANT: Degree = 4;
const DOMINANT: Degree = 5;
export const CADENCE_DEGREES: readonly Degree[] = [
  TONIC,
  SUBDOMINANT,
  DOMINANT,
  TONIC,
];
const CADENCE_DOMINANT_QUALITY: ChordQuality = 'major';

export function playbackFor(
  key: Key,
  kind: QuestionKind,
  degree: Degree,
): Playback {
  return {
    interval: semitonesAbove(key, degree),
    chord: kind === 'chords' ? chordQuality(key, degree) : null,
  };
}

export function cadenceChord(key: Key, degree: Degree): Playback {
  const playback = playbackFor(key, 'chords', degree);
  return degree === DOMINANT
    ? { ...playback, chord: CADENCE_DOMINANT_QUALITY }
    : playback;
}

export function cadencePlayback(key: Key): readonly Playback[] {
  return CADENCE_DEGREES.map((degree) => cadenceChord(key, degree));
}
