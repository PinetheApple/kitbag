import { describe, expect, it } from 'vitest';

import type { BandCents, IntonationSessionRecord } from '../logic.ts';
import {
  averageMiss,
  lastTargetText,
  leanText,
  noteAbove,
  noteName,
  resultCaption,
  signedCents,
  STRIP_END_LABELS,
  targetDetail,
  targetTitle,
  tightenedHint,
} from './earText.ts';

const A3 = 57;
const IN_A_ROW = 3;
const FIFTH_FROM_EQUAL = 1.955;
const MAJOR_THIRD_FROM_EQUAL = -13.686;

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

  it('gives the pure offset from equal to one decimal, signed', () => {
    expect(targetDetail(IN_A_ROW, FIFTH_FROM_EQUAL)).toBe(
      'Pure, +2.0 ¢ from equal · 3 in a row',
    );
    expect(targetDetail(IN_A_ROW, MAJOR_THIRD_FROM_EQUAL)).toBe(
      'Pure, −13.7 ¢ from equal · 3 in a row',
    );
  });

  it('labels the strip ends at its full scale', () => {
    expect(STRIP_END_LABELS).toEqual({ flat: '−50 ¢', sharp: '+50 ¢' });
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

function earSession(
  startedAtMs: number,
  intervalIndex: number,
  bestBand: BandCents,
): IntonationSessionRecord {
  return {
    id: String(startedAtMs),
    startedAtMs,
    target: { rootMidi: A3, intervalIndex },
    mode: 'tuneByEar',
    bestBand,
    leanCents: null,
    answered: 1,
    inBandCount: 1,
    score: 0,
    averageMissCents: 0,
    bestStreak: 1,
  };
}

describe('lastTargetText', () => {
  const FIFTH = 7;
  const FOURTH = 5;

  it('is empty before any session', () => {
    expect(lastTargetText([])).toBeNull();
  });

  it('names the latest target and the tightest band reached on it', () => {
    const history = [
      earSession(1, FIFTH, 5),
      earSession(3, FIFTH, 15),
      earSession(2, FOURTH, 5),
    ];
    expect(lastTargetText(history)).toBe('5th above A3 · best ±5 ¢');
  });

  it('ignores the bands reached on other targets', () => {
    const history = [earSession(2, FOURTH, 15), earSession(1, FIFTH, 5)];
    expect(lastTargetText(history)).toBe('4th above A3 · best ±15 ¢');
  });
});
