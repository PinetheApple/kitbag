import {
  modulo,
  noteName as spelledNoteName,
  OCTAVE_OF_MIDI_ZERO,
  octaveOf,
  SEMITONES_PER_OCTAVE,
  SHARP_NAMES,
} from '@kitbag/core-theory';

// Worklet-safe: the frame callback names the target note on the UI thread.

function pitchClassIndex(midi: number): number {
  'worklet';
  return modulo(Math.round(midi), SEMITONES_PER_OCTAVE);
}

/** Letter and accidental only, e.g. "G" or "F♯". */
export function pitchClassName(midi: number): string {
  'worklet';
  return SHARP_NAMES[pitchClassIndex(midi)] ?? '';
}

export function noteName(midi: number): string {
  'worklet';
  return spelledNoteName(midi, SHARP_NAMES);
}

/** Screen-reader form, e.g. 54 → "F sharp 3". */
export function spokenNoteName(midi: number): string {
  return `${pitchClassName(midi).replace('♯', ' sharp')} ${String(octaveOf(midi))}`;
}

const NOTE_PATTERN = /^(?<letter>[A-G])(?<sharp>♯?)(?<octave>-?\d+)$/;

/** Inverse of noteName. Throws on anything noteName would not produce. */
export function parseNote(name: string): number {
  const groups = NOTE_PATTERN.exec(name)?.groups;
  const pitchClass = SHARP_NAMES.indexOf(
    `${groups?.letter ?? ''}${groups?.sharp ?? ''}` as (typeof SHARP_NAMES)[number],
  );
  if (groups?.octave === undefined || pitchClass < 0) {
    throw new Error(`Not a note name: ${name}`);
  }
  return (
    (Number(groups.octave) - OCTAVE_OF_MIDI_ZERO) * SEMITONES_PER_OCTAVE +
    pitchClass
  );
}
