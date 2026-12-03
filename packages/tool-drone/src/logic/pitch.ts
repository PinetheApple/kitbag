import type { Bounds } from '@kitbag/core-plugin-api';
import { A4_MIDI, modulo, SEMITONES_PER_OCTAVE } from '@kitbag/core-theory';

export { noteName, octaveOf } from '@kitbag/core-theory';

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
