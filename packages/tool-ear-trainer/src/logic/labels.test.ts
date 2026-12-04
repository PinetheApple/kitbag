import { describe, expect, it } from 'vitest';

import { DEGREES } from '@kitbag/core-theory';

import { degreeLabel, degreesText, padCells } from './labels.ts';
import type { EarSettings } from './settings.ts';

const SETTINGS: EarSettings = {
  key: { tonic: 'A', mode: 'major' },
  reference: 'drone',
  kind: 'notes',
  degrees: [1, 2, 3, 4, 5, 6],
  labels: 'numbers',
  length: 20,
  intro: 'degrees',
};

describe('degreeLabel', () => {
  it('shows numbers or movable-do solfege', () => {
    expect(degreeLabel(SETTINGS.key, 5, 'numbers')).toBe('5');
    expect(DEGREES.map((d) => degreeLabel(SETTINGS.key, d, 'solfege'))).toEqual(
      ['Do', 'Re', 'Mi', 'Fa', 'Sol', 'La', 'Ti'],
    );
    expect(
      DEGREES.map((d) =>
        degreeLabel({ tonic: 'A', mode: 'minor' }, d, 'solfege'),
      ),
    ).toEqual(['Do', 'Re', 'Me', 'Fa', 'Sol', 'Le', 'Te']);
  });
});

describe('padCells', () => {
  it('draws the A major note pad with 7 out of play', () => {
    const cells = padCells(SETTINGS, DEGREES);
    expect(cells.map((c) => `${c.label} ${c.name}`)).toEqual([
      '1 A',
      '2 B',
      '3 C♯',
      '4 D',
      '5 E',
      '6 F♯',
      '7 G♯',
    ]);
    expect(cells.filter((c) => !c.inPlay).map((c) => c.degree)).toEqual([7]);
  });

  it('names chords on the chord pad', () => {
    const cells = padCells(
      { ...SETTINGS, kind: 'chords', labels: 'solfege' },
      DEGREES,
    );
    expect(cells[1]).toMatchObject({ label: 'Re', name: 'Bm' });
  });
});

describe('degreesText', () => {
  it('collapses runs of three or more', () => {
    expect(degreesText([1, 2, 3, 4, 5, 6])).toBe('1–6');
    expect(degreesText([6, 7])).toBe('6, 7');
    expect(degreesText([5, 1, 3, 2])).toBe('1–3, 5');
  });
});
