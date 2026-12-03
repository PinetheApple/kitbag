import { BPM_SOURCE, BPM_SOURCE_LABEL } from '@kitbag/core-state';
import { describe, expect, it } from 'vitest';

import { sheetSourceWords } from './sheetSourceWords.ts';
import { SET_TEMPO_HINT, tempoLine } from './tempoLine.ts';

const CARD_BPM = 120;
const TAP_COUNT = 7;
const NO_LOOKUP = { bpm: CARD_BPM, source: null, tried: [], looking: false };

const wordsFor = (inputs: Parameters<typeof tempoLine>[0]) =>
  sheetSourceWords(tempoLine(inputs));

describe('sheetSourceWords', () => {
  it('names no source and never the card prompt before any lookup', () => {
    const words = wordsFor(NO_LOOKUP);
    expect(words).toBe('');
    expect(words).not.toContain(SET_TEMPO_HINT);
  });

  it('names no source while the lookup runs', () => {
    expect(wordsFor({ ...NO_LOOKUP, looking: true })).toBe('');
  });

  it('names no source once the lookup found nothing', () => {
    expect(wordsFor({ ...NO_LOOKUP, tried: [BPM_SOURCE.library] })).toBe('');
  });

  it('names the library', () => {
    expect(wordsFor({ ...NO_LOOKUP, source: BPM_SOURCE.library })).toBe(
      'via your library',
    );
  });

  it('names GetSongBPM', () => {
    expect(wordsFor({ ...NO_LOOKUP, source: BPM_SOURCE.getSongBpm })).toBe(
      `via ${BPM_SOURCE_LABEL.getsongbpm}`,
    );
  });

  it('names the taps', () => {
    expect(
      wordsFor({ ...NO_LOOKUP, source: BPM_SOURCE.tap, tapCount: TAP_COUNT }),
    ).toBe('from your 7 taps');
  });

  it('names a typed tempo', () => {
    expect(wordsFor({ ...NO_LOOKUP, source: BPM_SOURCE.manual })).toBe(
      BPM_SOURCE_LABEL.manual,
    );
  });
});
