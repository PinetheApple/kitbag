import {
  KEY_TONICS,
  LETTER_PITCH_CLASSES,
  modulo,
  SEMITONES_PER_OCTAVE,
  type DroneAbsence,
  type Letter,
} from '@kitbag/core-plugin-api';

import {
  bestBandForTarget,
  type AnswerLimit,
  type BandCents,
  type EarAnswer,
  type EarSummary,
  type IntonationHistory,
  type IntonationMode,
  type Lean,
} from '../logic.ts';
import { STRIP_FULL_SCALE_CENTS } from './stripMath.ts';

const STAFF = {
  unison: 0,
  second: 1,
  third: 2,
  fourth: 3,
  fifth: 4,
  sixth: 5,
  seventh: 6,
  octave: 7,
} as const;

const INTERVALS = [
  { name: 'Unison', staff: STAFF.unison },
  { name: 'Min 2nd', staff: STAFF.second },
  { name: 'Maj 2nd', staff: STAFF.second },
  { name: 'Min 3rd', staff: STAFF.third },
  { name: 'Maj 3rd', staff: STAFF.third },
  { name: '4th', staff: STAFF.fourth },
  { name: 'Tritone', staff: STAFF.fifth },
  { name: '5th', staff: STAFF.fifth },
  { name: 'Min 6th', staff: STAFF.sixth },
  { name: 'Maj 6th', staff: STAFF.sixth },
  { name: 'Min 7th', staff: STAFF.seventh },
  { name: 'Maj 7th', staff: STAFF.seventh },
  { name: 'Octave', staff: STAFF.octave },
] as const;

export const INTERVAL_COUNT = INTERVALS.length;
const FIFTH_NAME = '5th';
export const FIFTH_INTERVAL = intervalIndexOf(FIFTH_NAME);
const LETTERS: readonly Letter[] = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
const ACCIDENTAL: Readonly<Record<number, string>> = {
  [-1]: '♭',
  0: '',
  1: '♯',
};
const MIDI_OCTAVE_SHIFT = 1;
export const MINUS = '−';
const CENTS = '¢';
const PERCENT = 100;
const MISS_DECIMALS = 1;
const FROM_EQUAL_DECIMALS = 1;
export const SEP = ' · ';

function octaveOf(naturalMidi: number): number {
  return Math.floor(naturalMidi / SEMITONES_PER_OCTAVE) - MIDI_OCTAVE_SHIFT;
}

function pitchClassName(midi: number): string {
  return KEY_TONICS.major[modulo(midi, SEMITONES_PER_OCTAVE)] ?? '';
}

export function noteName(midi: number): string {
  return `${pitchClassName(midi)}${String(octaveOf(midi))}`;
}

function letterIndex(midi: number): number {
  const name = pitchClassName(midi);
  return LETTERS.findIndex((letter) => name.startsWith(letter));
}

export function noteAbove(rootMidi: number, intervalIndex: number): string {
  const midi = rootMidi + intervalIndex;
  const steps = INTERVALS[intervalIndex]?.staff;
  if (steps === undefined) return noteName(midi);
  const letter = LETTERS[modulo(letterIndex(rootMidi) + steps, LETTERS.length)];
  if (letter === undefined) return noteName(midi);
  const half = SEMITONES_PER_OCTAVE / 2;
  const shift =
    modulo(midi - LETTER_PITCH_CLASSES[letter] + half, SEMITONES_PER_OCTAVE) -
    half;
  const accidental = ACCIDENTAL[shift];
  if (accidental === undefined) return noteName(midi);
  return `${letter}${accidental}${String(octaveOf(midi - shift))}`;
}

export function intervalName(intervalIndex: number): string {
  return INTERVALS[intervalIndex]?.name ?? '';
}

export function intervalAbove(rootMidi: number, intervalIndex: number): string {
  return `${intervalName(intervalIndex)} above ${noteName(rootMidi)}`;
}

export function targetTitle(rootMidi: number, intervalIndex: number): string {
  return `${intervalAbove(rootMidi, intervalIndex)}${SEP}${noteAbove(rootMidi, intervalIndex)}`;
}

export function signOf(value: number): string {
  'worklet';
  if (value > 0) return '+';
  return value < 0 ? MINUS : '';
}

export function signedCents(cents: number): string {
  const whole = Math.round(cents);
  return `${signOf(whole)}${String(Math.abs(whole))} ${CENTS}`;
}

export function intervalIndexOf(
  name: (typeof INTERVALS)[number]['name'],
): number {
  return INTERVALS.findIndex((interval) => interval.name === name);
}

export function signedTenths(cents: number): string {
  const shown = Number(cents.toFixed(FROM_EQUAL_DECIMALS));
  return `${signOf(shown)}${Math.abs(shown).toFixed(FROM_EQUAL_DECIMALS)} ${CENTS}`;
}

export function pureDetail(centsFromEqual: number): string {
  return `Pure, ${signedTenths(centsFromEqual)} from equal`;
}

export function targetDetail(inARow: number, centsFromEqual: number): string {
  return `${pureDetail(centsFromEqual)}${SEP}${String(inARow)} in a row`;
}

export function bandLabel(band: number): string {
  return `±${String(band)} ${CENTS}`;
}

export function bandEdgeLabel(band: number, side: -1 | 1): string {
  return `${side < 0 ? MINUS : '+'}${String(band)}`;
}

export const STRIP_END_LABELS = {
  flat: `${bandEdgeLabel(STRIP_FULL_SCALE_CENTS, -1)} ${CENTS}`,
  sharp: `${bandEdgeLabel(STRIP_FULL_SCALE_CENTS, 1)} ${CENTS}`,
} as const;

export const CENTRE_LABEL = 'Centre';
export const ZERO_LABEL = '0';
export const LISTEN_CAPTION = 'Listen · let go to answer';
export const STOPPED_CAPTION = 'Stopped';
export const START_HINT =
  'Plays the drone, then a detuned tone. No microphone.';
export const NO_DRONE_HINTS: Readonly<Record<DroneAbsence, string>> = {
  switchedOff: 'Starts once Drone is on.',
  notInstalled: 'Starts once Drone is installed.',
};
export const SAVED_NOTE = 'Saved on this phone.';
export const TONE_FAILED_CAPTION = 'Couldn’t start the tone.';

export const MODE_NAMES: Readonly<Record<IntonationMode, string>> = {
  singOrPlay: 'Sing or play',
  tuneByEar: 'Tune by ear',
};

export function droneTitle(rootMidi: number): string {
  return `Drone${SEP}${noteName(rootMidi)}`;
}

export function droneSubtitle(
  voicing: string,
  instrument: string,
  on: boolean,
): string {
  return [voicing, instrument, on ? 'playing' : 'off']
    .filter(Boolean)
    .join(SEP);
}

export function targetCaption(rootMidi: number, intervalIndex: number): string {
  return `Target${SEP}${intervalAbove(rootMidi, intervalIndex)}`;
}

function missWords(missCents: number): string {
  const size = Math.abs(missCents);
  if (size === 0) return 'on pure';
  return `${String(size)} ${CENTS} ${missCents > 0 ? 'sharp' : 'flat'}`;
}

export function resultCaption(answer: EarAnswer): string {
  const verdict = answer.inBand ? 'In band' : 'Out of band';
  return [
    verdict,
    missWords(answer.missCents),
    `${String(answer.score)} points`,
  ].join(SEP);
}

const COUNT_WORDS = ['No', 'One', 'Two', 'Three', 'Four', 'Five'] as const;

function countWord(count: number): string {
  return COUNT_WORDS[count] ?? String(count);
}

export function tightenedHint(band: BandCents, inARow: number): string {
  return `${countWord(inARow)} in a row: the next answer is at ${bandLabel(band)}.`;
}

export function limitLabel(limit: AnswerLimit): string {
  return limit === 'open' ? 'Open' : `${String(limit)} answers`;
}

export function percentOf(ratio: number): string {
  return `${String(Math.round(ratio * PERCENT))}%`;
}

export function accuracyDetail(summary: EarSummary): string {
  return `in band${SEP}${String(summary.inBandCount)} of ${String(summary.answered)} answers`;
}

export function averageMiss(cents: number | null): string {
  return cents === null ? '' : `${cents.toFixed(MISS_DECIMALS)} ${CENTS}`;
}

export function leanText(lean: Lean | null): string {
  if (lean === null) return '';
  if (lean.direction === 'pure') return 'On pure';
  return `${String(Math.round(lean.cents))} ${CENTS} ${lean.direction} of pure`;
}

export function streakText(bestStreak: number): string {
  return `${String(bestStreak)} in band`;
}

export function bestText(ratio: number): string {
  return `${percentOf(ratio)} of answers in band is your best by ear for this target.`;
}

export function lastTargetText(history: IntonationHistory): string | null {
  const last = history.reduce<IntonationHistory[number] | undefined>(
    (latest, record) =>
      latest === undefined || record.startedAtMs > latest.startedAtMs
        ? record
        : latest,
    undefined,
  );
  if (last === undefined) return null;
  const { rootMidi, intervalIndex } = last.target;
  const best = bestBandForTarget(history, last.target) ?? last.bestBand;
  return `${intervalAbove(rootMidi, intervalIndex)}${SEP}best ${bandLabel(best)}`;
}
