import { describe, expect, it } from 'vitest';

import {
  averageMiss,
  leanText,
  noteAbove,
  noteName,
  resultCaption,
  signedCents,
  targetTitle,
  tightenedHint,
} from './earText.ts';

const A3 = 57;

describe('earText', () => {
  it('names the target as drawn', () => {
    expect(noteName(A3)).toBe('A3');
    expect(targetTitle(A3, 7)).toBe('5th above A3 · E4');
  });

  it('spells each target by interval over A3', () => {
    const notes = Array.from({ length: 13 }, (_, i) => noteAbove(A3, i));
    expect(notes).toEqual([
      'A3',
      'B♭3',
      'B3',
      'C4',
      'C♯4',
      'D4',
      'E♭4',
      'E4',
      'F4',
      'F♯4',
      'G4',
      'G♯4',
      'A4',
    ]);
  });

  it('signs cents with a true minus', () => {
    expect(signedCents(3)).toBe('+3 ¢');
    expect(signedCents(-22)).toBe('−22 ¢');
    expect(signedCents(0)).toBe('0 ¢');
  });

  it('captions a result with verdict, miss and points', () => {
    expect(
      resultCaption({ missCents: 3, band: 15, inBand: true, score: 80 }),
    ).toBe('In band · 3 ¢ sharp · 80 points');
    expect(
      resultCaption({ missCents: -22, band: 10, inBand: false, score: 0 }),
    ).toBe('Out of band · 22 ¢ flat · 0 points');
  });

  it('words the band tightening as drawn', () => {
    expect(tightenedHint(10, 3)).toBe(
      'Three in a row: the next answer is at ±10 ¢.',
    );
  });

  it('words the summary rows', () => {
    expect(averageMiss(6.24)).toBe('6.2 ¢');
    expect(leanText({ direction: 'flat', cents: 2.2 })).toBe(
      '2 ¢ flat of pure',
    );
  });
});
