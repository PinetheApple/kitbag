import { romanNumeral, type Degree, type Key } from '@kitbag/core-theory';

import { tonesInScale } from './chords.ts';
import {
  CADENCE_DEGREES,
  cadenceChord,
  playbackFor,
  TONIC,
  type Playback,
} from './playback.ts';
import type { Intro, Reference } from './settings.ts';

export const DEFAULT_INTRO: Intro = 'degrees';

const LADDER_MIN_STEPS = 2;

export interface IntroStep {
  readonly label: string;
  readonly playback: Playback;
  readonly sounding: readonly Degree[];
}

export function introAvailable(intro: Intro, reference: Reference): boolean {
  return intro !== 'cadence' || reference !== 'cadence';
}

export function introFor(intro: Intro, reference: Reference): Intro {
  return introAvailable(intro, reference) ? intro : DEFAULT_INTRO;
}

export function introDegrees(degrees: readonly Degree[]): readonly Degree[] {
  return [...new Set(degrees)].sort((a, b) => a - b);
}

export function onlyTonic(degrees: readonly Degree[]): boolean {
  return degrees.every((degree) => degree === TONIC);
}

export function hasLadder(steps: readonly IntroStep[]): boolean {
  return steps.length >= LADDER_MIN_STEPS;
}

function noteStep(key: Key, degree: Degree): IntroStep {
  return {
    label: String(degree),
    playback: playbackFor(key, 'notes', degree),
    sounding: [degree],
  };
}

function cadenceStep(key: Key, degree: Degree): IntroStep {
  const playback = cadenceChord(key, degree);
  const numeral = romanNumeral(degree);
  return {
    label: playback.chord === 'major' ? numeral : numeral.toLowerCase(),
    playback,
    sounding: tonesInScale(key, degree, playback.chord),
  };
}

export function introSteps(
  key: Key,
  intro: Intro,
  degrees: readonly Degree[],
): readonly IntroStep[] {
  if (intro === 'cadence') {
    return CADENCE_DEGREES.map((degree) => cadenceStep(key, degree));
  }
  const tonic = noteStep(key, TONIC);
  const upTheScale = introDegrees(degrees);
  if (intro === 'root' || onlyTonic(upTheScale)) return [tonic];
  return [...upTheScale.map((degree) => noteStep(key, degree)), tonic];
}
