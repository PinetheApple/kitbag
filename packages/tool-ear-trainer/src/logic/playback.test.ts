import { describe, expect, it } from 'vitest';

import { CHORD_QUALITIES } from './chords.ts';
import { cadencePlayback, playbackFor, type Playback } from './playback.ts';
import { effectiveReference, isComplete } from './settings.ts';
import { DEGREES, KEY_TONICS, MODES, SEMITONES_PER_OCTAVE } from './theory.ts';

const A_MAJOR = { tonic: 'A', mode: 'major' } as const;
const ENGINE_VOICINGS = new Set(['root', 'major', 'minor', 'diminished']);
const ALL_KEYS = KEY_TONICS.flatMap((tonic) =>
  MODES.map((mode) => ({ tonic, mode })),
);

function voicing(playback: Playback): string {
  return playback.chord ?? 'root';
}

describe('playbackFor', () => {
  it('plays a note as the pure interval index over the drone root', () => {
    expect(playbackFor(A_MAJOR, 'notes', 5)).toEqual({
      interval: 7,
      chord: null,
    });
    expect(playbackFor(A_MAJOR, 'chords', 2)).toEqual({
      interval: 2,
      chord: 'minor',
    });
  });

  it('stays inside one octave above the root', () => {
    for (const tonic of KEY_TONICS)
      for (const mode of MODES)
        for (const degree of DEGREES) {
          const { interval } = playbackFor({ tonic, mode }, 'notes', degree);
          expect(interval).toBeGreaterThanOrEqual(0);
          expect(interval).toBeLessThan(SEMITONES_PER_OCTAVE);
        }
  });
});

describe('cadence fallback', () => {
  it('plays I IV V I in a major key', () => {
    expect(cadencePlayback(A_MAJOR)).toEqual([
      { interval: 0, chord: 'major' },
      { interval: 5, chord: 'major' },
      { interval: 7, chord: 'major' },
      { interval: 0, chord: 'major' },
    ]);
  });

  it('plays i iv V i in a minor key with the harmonic-minor dominant', () => {
    expect(cadencePlayback({ tonic: 'C', mode: 'minor' })).toEqual([
      { interval: 0, chord: 'minor' },
      { interval: 5, chord: 'minor' },
      { interval: 7, chord: 'major' },
      { interval: 0, chord: 'minor' },
    ]);
  });

  it('falls back to the cadence when the drone is missing or off', () => {
    expect(effectiveReference('drone', 'on')).toBe('drone');
    expect(effectiveReference('drone', 'missing')).toBe('cadence');
    expect(effectiveReference('drone', 'off')).toBe('cadence');
    expect(effectiveReference('cadence', 'on')).toBe('cadence');
  });
});

describe('engine voicings', () => {
  it('only asks the engine for voicings it plays', () => {
    const emitted = ALL_KEYS.flatMap((key) => [
      ...cadencePlayback(key),
      ...DEGREES.flatMap((degree) => [
        playbackFor(key, 'notes', degree),
        playbackFor(key, 'chords', degree),
      ]),
    ]).map(voicing);
    for (const quality of [...emitted, ...CHORD_QUALITIES]) {
      expect(ENGINE_VOICINGS).toContain(quality);
    }
  });
});

describe('isComplete', () => {
  it('ends fixed sessions at their length and never ends open ones', () => {
    expect(isComplete(19, 20)).toBe(false);
    expect(isComplete(20, 20)).toBe(true);
    expect(isComplete(50, 50)).toBe(true);
    expect(isComplete(1000, 'open')).toBe(false);
  });
});
