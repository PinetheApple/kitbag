import { KB_TONE_TIMBRE } from '@kitbag/core-native';
import { describe, expect, it } from 'vitest';

import {
  defaultInstrument,
  instruments,
  instrumentAsset,
  instrumentForTimbre,
  instrumentOf,
} from './catalogue.ts';

const {
  KB_TONE_TIMBRE_SINE: SINE,
  KB_TONE_TIMBRE_SOFT: SOFT,
  KB_TONE_TIMBRE_REED: REED,
  KB_TONE_TIMBRE_ORGAN: ORGAN,
  KB_TONE_TIMBRE_PIANO: PIANO,
  KB_TONE_TIMBRE_PAD: PAD,
  KB_TONE_TIMBRE_GUITAR: GUITAR,
  KB_TONE_TIMBRE_STRINGS: STRINGS,
} = KB_TONE_TIMBRE;
const NOT_A_TIMBRE = 99;

describe('the instrument catalogue', () => {
  it('offers the five drawn instruments, in order, named by the engine', () => {
    expect(instruments().map(({ id, name }) => [id, name])).toEqual([
      [PIANO, 'Piano'],
      [PAD, 'Pad'],
      [GUITAR, 'Guitar'],
      [STRINGS, 'Strings'],
      [SINE, 'Sine'],
    ]);
  });

  it('marks only Piano and Guitar as fading to a quiet hold', () => {
    expect(
      instruments()
        .filter((i) => i.fadesToHold)
        .map((i) => i.name),
    ).toEqual(['Piano', 'Guitar']);
  });

  it('starts a fresh install on Piano', () => {
    expect(defaultInstrument()).toBe(PIANO);
  });

  it.each([
    [SINE, SINE],
    [SOFT, PAD],
    [ORGAN, PAD],
    [REED, STRINGS],
    [PIANO, PIANO],
    [PAD, PAD],
    [GUITAR, GUITAR],
    [STRINGS, STRINGS],
  ])('maps saved timbre %i to instrument %i', (saved, instrument) => {
    expect(instrumentForTimbre(saved)?.id).toBe(instrument);
  });

  it('refuses a value that is no timbre', () => {
    expect(instrumentForTimbre(NOT_A_TIMBRE)).toBeUndefined();
    expect(instrumentOf(NOT_A_TIMBRE).id).toBe(defaultInstrument());
  });

  it('names the shipped asset folder after the instrument', () => {
    expect(instrumentAsset(instrumentOf(STRINGS))).toBe('strings');
  });
});
