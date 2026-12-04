import { KB_TUNER_INSTRUMENT, KB_TUNER_MAX_STRINGS } from '@kitbag/core-native';
import { isValidTuning } from '@kitbag/core-state';
import { describe, expect, it } from 'vitest';

import {
  addString,
  BUILT_IN_TUNINGS,
  DEFAULT_TUNING,
  deleteTuningText,
  deleteTuningTitle,
  isSavableDraft,
  pegItems,
  removeString,
  sameTuning,
  tuningAfterDelete,
  stepStringNote,
  tuningLabel,
} from './tunings.ts';

const STANDARD = [40, 45, 50, 55, 59, 64];

describe('the delete confirm', () => {
  it('names the tuning and counts its strings', () => {
    expect(deleteTuningTitle('Open G')).toBe('Delete “Open G”?');
    expect(deleteTuningText(STANDARD.length)).toBe(
      'The tuning and its 6 strings are removed from this phone. This cannot be undone.',
    );
    expect(deleteTuningText(1)).toMatch(/its 1 string are removed/);
  });
});

describe('deleting a custom tuning', () => {
  const guitar = KB_TUNER_INSTRUMENT.KB_TUNER_INSTRUMENT_GUITAR;
  const bass = KB_TUNER_INSTRUMENT.KB_TUNER_INSTRUMENT_BASS;
  const other = KB_TUNER_INSTRUMENT.KB_TUNER_INSTRUMENT_OTHER;
  const selected = {
    name: 'Open G',
    instrument: guitar,
    notes: STANDARD,
    customId: 7,
  };

  it('switches the selected tuning to its instrument default', () => {
    expect(tuningAfterDelete(selected, 7)).toBe(DEFAULT_TUNING);
    expect(
      tuningAfterDelete({ ...selected, instrument: bass }, 7),
    ).toMatchObject({ name: '4-string standard', instrument: bass });
  });

  it('falls back to guitar Standard E for an instrument with no built-in tuning', () => {
    expect(tuningAfterDelete({ ...selected, instrument: other }, 7)).toBe(
      DEFAULT_TUNING,
    );
  });

  it('leaves another selected tuning alone', () => {
    expect(tuningAfterDelete(selected, 8)).toBeUndefined();
    expect(tuningAfterDelete(DEFAULT_TUNING, 7)).toBeUndefined();
  });
});

describe('built-in tunings', () => {
  it('carry the planned MIDI notes, low string first', () => {
    const byName = Object.fromEntries(
      BUILT_IN_TUNINGS.map((t) => [
        `${String(t.instrument)}:${t.name}`,
        t.notes,
      ]),
    );
    const guitar = KB_TUNER_INSTRUMENT.KB_TUNER_INSTRUMENT_GUITAR;
    const bass = KB_TUNER_INSTRUMENT.KB_TUNER_INSTRUMENT_BASS;
    const uke = KB_TUNER_INSTRUMENT.KB_TUNER_INSTRUMENT_UKULELE;
    expect(byName[`${String(guitar)}:Standard E`]).toEqual(STANDARD);
    expect(byName[`${String(guitar)}:Drop D`]).toEqual([
      38, 45, 50, 55, 59, 64,
    ]);
    expect(byName[`${String(guitar)}:DADGAD`]).toEqual([
      38, 45, 50, 55, 57, 62,
    ]);
    expect(byName[`${String(guitar)}:Half-step down`]).toEqual([
      39, 44, 49, 54, 58, 63,
    ]);
    expect(byName[`${String(bass)}:4-string standard`]).toEqual([
      28, 33, 38, 43,
    ]);
    expect(byName[`${String(bass)}:5-string standard`]).toEqual([
      23, 28, 33, 38, 43,
    ]);
    expect(byName[`${String(uke)}:Standard C`]).toEqual([67, 60, 64, 69]);
  });

  it('are all tunings the engine accepts', () => {
    for (const tuning of BUILT_IN_TUNINGS) {
      expect(isValidTuning(tuning)).toBe(true);
    }
  });

  it('open on guitar standard', () => {
    expect(DEFAULT_TUNING.notes).toEqual(STANDARD);
    expect(tuningLabel(DEFAULT_TUNING)).toBe('Guitar · Standard E');
  });
});

describe('pegItems', () => {
  it('reads E A D G B e with strings numbered from the top', () => {
    const pegs = pegItems(STANDARD, []);
    expect(pegs.map((p) => p.note)).toEqual(['E', 'A', 'D', 'G', 'B', 'e']);
    expect(pegs.map((p) => p.stringNumber)).toEqual([
      '6',
      '5',
      '4',
      '3',
      '2',
      '1',
    ]);
  });

  it('lowercases only a repeated top letter', () => {
    expect(pegItems([38, 45, 50, 55, 57, 62], []).map((p) => p.note)).toEqual([
      'D',
      'A',
      'D',
      'G',
      'A',
      'd',
    ]);
    expect(pegItems([28, 33, 38, 43], []).map((p) => p.note)).toEqual([
      'E',
      'A',
      'D',
      'G',
    ]);
  });

  it('marks tuned strings and says so to screen readers', () => {
    const pegs = pegItems(STANDARD, [0, 3]);
    expect(pegs.map((p) => p.tuned)).toEqual([
      true,
      false,
      false,
      true,
      false,
      false,
    ]);
    expect(pegs[0]?.accessibilityLabel).toBe('String 6, E 2, in tune');
    expect(pegs[1]?.accessibilityLabel).toBe('String 5, A 2');
  });
});

describe('sameTuning', () => {
  it('matches custom tunings by id and built-ins by content', () => {
    expect(sameTuning(DEFAULT_TUNING, { ...DEFAULT_TUNING })).toBe(true);
    expect(sameTuning(DEFAULT_TUNING, { ...DEFAULT_TUNING, customId: 1 })).toBe(
      false,
    );
    expect(
      sameTuning(
        { ...DEFAULT_TUNING, customId: 1 },
        { ...DEFAULT_TUNING, name: 'Renamed', customId: 1 },
      ),
    ).toBe(true);
  });
});

describe('tuning editor steps', () => {
  it('steps one string within the MIDI range', () => {
    expect(stepStringNote(STANDARD, 0, -2)).toEqual([38, 45, 50, 55, 59, 64]);
    expect(stepStringNote([0, 127], 0, -1)).toEqual([0, 127]);
    expect(stepStringNote([0, 127], 1, 1)).toEqual([0, 127]);
  });

  it('adds and removes top strings within the engine limit', () => {
    expect(addString([40])).toEqual([40, 40]);
    expect(removeString([40, 45])).toEqual([40]);
    expect(removeString([40])).toEqual([40]);
    const full = Array.from({ length: KB_TUNER_MAX_STRINGS }, () => 40);
    expect(addString(full)).toBe(full);
  });

  it('refuses an unnamed draft or an unknown instrument', () => {
    const draft = { name: 'Open G', instrument: 0, notes: STANDARD };
    expect(isSavableDraft(draft)).toBe(true);
    expect(isSavableDraft({ ...draft, name: '  ' })).toBe(false);
    expect(isSavableDraft({ ...draft, instrument: 9 })).toBe(false);
    expect(isSavableDraft({ ...draft, notes: [] })).toBe(false);
  });
});
