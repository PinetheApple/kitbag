import {
  modulo,
  SEMITONES_PER_OCTAVE,
  type Bounds,
} from '@kitbag/core-plugin-api';

import { CHROMATIC_NAMES } from '../chromatic.ts';

const A4_MIDI = 69;
const OCTAVE_OF_MIDI_ZERO = -1;
const CENTS_PER_OCTAVE = 1200;
const OCTAVE_RATIO = 2;

export function clampTo(value: number, bounds: Bounds): number {
  return Math.min(bounds.max, Math.max(bounds.min, value));
}

function within(value: number, bounds: Bounds): boolean {
  return value >= bounds.min && value <= bounds.max;
}

export function pitchClassOf(note: number): number {
  return modulo(note, SEMITONES_PER_OCTAVE);
}

export function octaveOf(note: number): number {
  return Math.floor(note / SEMITONES_PER_OCTAVE) + OCTAVE_OF_MIDI_ZERO;
}

export function noteName(note: number): string {
  const tonic = CHROMATIC_NAMES[pitchClassOf(note)];
  if (tonic === undefined) throw new Error(`No name for ${String(note)}`);
  return `${tonic}${String(octaveOf(note))}`;
}

export function withPitchClass(
  note: number,
  pitchClass: number,
  bounds: Bounds,
): number {
  const moved = note - pitchClassOf(note) + pitchClass;
  if (moved > bounds.max) return moved - SEMITONES_PER_OCTAVE;
  if (moved < bounds.min) return moved + SEMITONES_PER_OCTAVE;
  return moved;
}

export function octaveStepped(
  note: number,
  step: number,
  bounds: Bounds,
): number | null {
  const stepped = note + step * SEMITONES_PER_OCTAVE;
  return within(stepped, bounds) ? stepped : null;
}

export function rootHz(note: number, a4Hz: number, fineCents: number): number {
  const semitones = note - A4_MIDI;
  return (
    a4Hz *
    OCTAVE_RATIO **
      (semitones / SEMITONES_PER_OCTAVE + fineCents / CENTS_PER_OCTAVE)
  );
}
