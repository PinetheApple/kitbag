import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import {
  collectTone,
  parseDefineEnumList,
  parseDefineFlagList,
} from './native-constants.ts';

const toneHeader = readFileSync(
  join(
    import.meta.dirname,
    '..',
    '..',
    '..',
    'native',
    'audio_core',
    'include',
    'kitbag_tone_api.h',
  ),
  'utf8',
);

const members = [
  { name: 'KB_TONE_TIMBRE_SINE', value: 0 },
  { name: 'KB_TONE_TIMBRE_PAD', value: 5 },
];

describe('tone timbre tables', () => {
  it('reads flag lists and throws on anything but 0 or 1', () => {
    expect(parseDefineFlagList('#define F {0, 1, 1}', 'F')).toEqual([
      false,
      true,
      true,
    ]);
    expect(() => parseDefineFlagList('#define F {0, 2}', 'F')).toThrow(/F/);
  });

  it('reads enum-member lists as values and throws on an unknown member', () => {
    const header = '#define L {KB_TONE_TIMBRE_PAD, KB_TONE_TIMBRE_SINE}';
    expect(parseDefineEnumList(header, 'L', members)).toEqual([5, 0]);
    expect(() =>
      parseDefineEnumList('#define L {KB_TONE_TIMBRE_ORGAN}', 'L', members),
    ).toThrow(/KB_TONE_TIMBRE_ORGAN/);
  });

  it('reads every per-timbre table from kitbag_tone_api.h', () => {
    const tone = collectTone(toneHeader);
    expect(tone.timbreSampled).toEqual([
      false,
      false,
      false,
      false,
      true,
      false,
      true,
      true,
    ]);
    expect(tone.timbreAssets).toEqual([
      '',
      '',
      '',
      '',
      'piano',
      '',
      'guitar',
      'strings',
    ]);
    expect(tone.timbreHoldsQuietly).toEqual([
      false,
      false,
      false,
      false,
      true,
      false,
      true,
      false,
    ]);
    expect(tone.timbreSuccessors).toEqual([0, 5, 7, 5, 4, 5, 6, 7]);
    expect(tone.pickerTimbres).toEqual([4, 5, 6, 7, 0]);
  });

  it('throws when a per-timbre table misses a timbre', () => {
    const short = toneHeader.replace(
      /#define KB_TONE_TIMBRE_SAMPLED \{[^}]*\}/,
      '#define KB_TONE_TIMBRE_SAMPLED {0, 0, 0, 0, 1, 0, 1}',
    );
    expect(() => collectTone(short)).toThrow(/KB_TONE_TIMBRES/);
  });
});
