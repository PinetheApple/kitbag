import { describe, expect, it } from 'vitest';

import { a4Text, fineTuneText, homeSubtext, readoutCaption } from './text.ts';
import { DRONE_VOICINGS } from './voicings.ts';

const A3 = 57;

describe('drone text', () => {
  it('offers the four drawn voicings, in order', () => {
    expect(DRONE_VOICINGS.map((v) => v.label)).toEqual([
      'Root',
      'Root + 5th',
      'Major',
      'Minor',
    ]);
  });

  it('captions the readout with the voicing and the root in Hz', () => {
    expect(readoutCaption('rootFifth', 220)).toBe('ROOT + 5TH · 220.0 HZ');
    expect(readoutCaption('root', 207.6523)).toBe('ROOT · 207.7 HZ');
  });

  it('gives Home the root and the voicing', () => {
    expect(homeSubtext(A3, 'rootFifth')).toBe('A3 · root + 5th');
  });

  it('signs the fine tune away from zero', () => {
    expect(fineTuneText(0)).toBe('0 ¢');
    expect(fineTuneText(5)).toBe('+5 ¢');
    expect(fineTuneText(-5)).toBe('−5 ¢');
  });

  it('shows A4 in whole hertz', () => {
    expect(a4Text(442)).toBe('442 Hz');
  });
});
