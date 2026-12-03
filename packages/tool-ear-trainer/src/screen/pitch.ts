import {
  KEY_TONICS,
  KEYS,
  modulo,
  SEMITONES_PER_OCTAVE,
  type Key,
  type KeyTonic,
  type Mode,
} from '@kitbag/core-plugin-api';

const HALF_OCTAVE = SEMITONES_PER_OCTAVE / 2;
const OCTAVE_OF_MIDI_ZERO = -1;

export function tonicPitchClass(key: Key): number {
  const tonics: readonly KeyTonic[] = KEY_TONICS[key.mode];
  return tonics.indexOf(key.tonic);
}

export function keyAt(mode: Mode, pitchClass: number): Key | undefined {
  return KEYS.find(
    (key) => key.mode === mode && tonicPitchClass(key) === pitchClass,
  );
}

export function rootNear(key: Key, nearMidi: number): number {
  const shift =
    modulo(
      tonicPitchClass(key) - nearMidi + HALF_OCTAVE,
      SEMITONES_PER_OCTAVE,
    ) - HALF_OCTAVE;
  return nearMidi + shift;
}

export function rootName(key: Key, rootMidi: number): string {
  const octave =
    Math.floor(rootMidi / SEMITONES_PER_OCTAVE) + OCTAVE_OF_MIDI_ZERO;
  return `${key.tonic}${String(octave)}`;
}
