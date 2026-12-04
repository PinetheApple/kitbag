import { describe, expect, it, vi } from 'vitest';

vi.mock('@kitbag/core-native', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@kitbag/core-native')>()),
  KB_TONE_PICKER_TIMBRES: [6, 0, 4],
  KB_TONE_TIMBRE_SAMPLED: [
    false,
    false,
    false,
    false,
    false,
    false,
    true,
    true,
  ],
  KB_TONE_TIMBRE_ASSETS: ['', '', '', '', '', '', 'nylon', 'bowed'],
  KB_TONE_TIMBRE_HOLDS_QUIETLY: [
    true,
    false,
    false,
    false,
    false,
    false,
    false,
    false,
  ],
  KB_TONE_TIMBRE_SUCCESSORS: [0, 6, 6, 0, 4, 0, 6, 4],
}));

const {
  instruments,
  instrumentAsset,
  instrumentForTimbre,
  instrumentOf,
  isSampled,
} = await import('./catalogue.ts');

const SINE = 0;
const SOFT = 1;
const ORGAN = 3;
const PIANO = 4;
const PAD = 5;
const GUITAR = 6;
const STRINGS = 7;

describe('the catalogue follows the engine tables', () => {
  it('offers the engine picker timbres, in its order', () => {
    expect(instruments().map(({ id, name }) => [id, name])).toEqual([
      [GUITAR, 'Guitar'],
      [SINE, 'Sine'],
      [PIANO, 'Piano'],
    ]);
  });

  it('takes the quiet hold from the engine', () => {
    expect(
      instruments()
        .filter((i) => i.fadesToHold)
        .map((i) => i.id),
    ).toEqual([SINE]);
  });

  it('maps a stored timbre through the engine successors', () => {
    expect(instrumentForTimbre(SOFT)?.id).toBe(GUITAR);
    expect(instrumentForTimbre(ORGAN)?.id).toBe(SINE);
    expect(instrumentForTimbre(STRINGS)?.id).toBe(PIANO);
  });

  it('loads only what the engine marks sampled, from its asset folder', () => {
    expect(isSampled(PIANO)).toBe(false);
    expect(isSampled(GUITAR)).toBe(true);
    expect(instrumentAsset(instrumentOf(GUITAR))).toBe('nylon');
    expect(
      instrumentAsset({ id: STRINGS, name: 'Strings', fadesToHold: false }),
    ).toBe('bowed');
    expect(instrumentAsset({ id: PAD, name: 'Pad', fadesToHold: false })).toBe(
      '',
    );
  });
});
