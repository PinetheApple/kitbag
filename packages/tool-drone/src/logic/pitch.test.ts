import { describe, expect, it } from 'vitest';

import { CONSTANTS } from '../testing/fakeHost.test-helper.ts';
import {
  clampTo,
  noteName,
  octaveOf,
  octaveStepped,
  pitchClassOf,
  rootHz,
  withPitchClass,
} from './pitch.ts';

const BOUNDS = CONSTANTS.noteBounds;
const A3 = 57;
const C4 = 60;
const A4 = 69;
const G9 = 127;
const C_MINUS_1 = 0;
const A_PITCH_CLASS = 9;
const C_PITCH_CLASS = 0;
const B_PITCH_CLASS = 11;
const OCTAVE = 12;
const BAROQUE_A4 = 415;
const CONCERT_A4 = 440;
const HZ_TOLERANCE_DIGITS = 6;

describe('note naming', () => {
  it('spells the root with its octave, MIDI 60 as C4', () => {
    expect(noteName(C4)).toBe('C4');
    expect(noteName(A3)).toBe('A3');
    expect(noteName(A3 + 1)).toBe('B♭3');
    expect(noteName(C4 + 1)).toBe('C♯4');
  });

  it('splits a note into pitch class and octave', () => {
    expect(pitchClassOf(A3)).toBe(A_PITCH_CLASS);
    expect(octaveOf(A3)).toBe(3);
    expect(octaveOf(C_MINUS_1)).toBe(-1);
  });
});

describe('choosing a root', () => {
  it('keeps the octave when the pitch class changes', () => {
    expect(withPitchClass(A3, C_PITCH_CLASS, BOUNDS)).toBe(A3 - A_PITCH_CLASS);
  });

  it('drops an octave when the same octave would leave the engine range', () => {
    expect(withPitchClass(G9, B_PITCH_CLASS, BOUNDS)).toBe(G9 + 4 - OCTAVE);
  });

  it('steps an octave within the engine range', () => {
    expect(octaveStepped(A3, 1, BOUNDS)).toBe(A3 + OCTAVE);
    expect(octaveStepped(A3, -1, BOUNDS)).toBe(A3 - OCTAVE);
  });

  it('refuses an octave step that leaves the engine range', () => {
    expect(octaveStepped(G9, 1, BOUNDS)).toBeNull();
    expect(octaveStepped(C_MINUS_1 + 1, -1, BOUNDS)).toBeNull();
  });
});

describe('root frequency', () => {
  it('is A4 itself at MIDI 69', () => {
    expect(rootHz(A4, CONCERT_A4, 0)).toBe(CONCERT_A4);
  });

  it('follows the shared A4 an octave down', () => {
    expect(rootHz(A3, CONCERT_A4, 0)).toBeCloseTo(220, HZ_TOLERANCE_DIGITS);
    expect(rootHz(A3, BAROQUE_A4, 0)).toBeCloseTo(207.5, HZ_TOLERANCE_DIGITS);
  });

  it('adds the fine tune: 1200 cents is an octave', () => {
    expect(rootHz(A3, CONCERT_A4, 1200)).toBeCloseTo(
      CONCERT_A4,
      HZ_TOLERANCE_DIGITS,
    );
  });
});

describe('clampTo', () => {
  it('holds a value inside the bounds', () => {
    expect(clampTo(80, CONSTANTS.fineCentsBounds)).toBe(50);
    expect(clampTo(-80, CONSTANTS.fineCentsBounds)).toBe(-50);
    expect(clampTo(3, CONSTANTS.fineCentsBounds)).toBe(3);
  });
});
