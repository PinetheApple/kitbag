import { describe, expect, it } from 'vitest';

import { INITIAL_STATE } from '../context.ts';
import {
  DEFAULT_INTRO,
  introAvailable,
  introFor,
  introSteps,
  type IntroStep,
} from './intro.ts';

const A_MAJOR = { tonic: 'A', mode: 'major' } as const;
const C_MINOR = { tonic: 'C', mode: 'minor' } as const;
const ONE_TO_SIX = [1, 2, 3, 4, 5, 6] as const;

const labels = (steps: readonly IntroStep[]) => steps.map((s) => s.label);
const intervals = (steps: readonly IntroStep[]) =>
  steps.map((s) => s.playback.interval);

describe('introSteps', () => {
  it('plays only the root for Root', () => {
    const steps = introSteps(A_MAJOR, 'root', ONE_TO_SIX);
    expect(labels(steps)).toEqual(['1']);
    expect(steps.map((s) => s.playback)).toEqual([
      { interval: 0, chord: null },
    ]);
    expect(steps.map((s) => s.sounding)).toEqual([[1]]);
  });

  it('plays each selected degree up the scale, then the root, for Degrees', () => {
    const steps = introSteps(A_MAJOR, 'degrees', ONE_TO_SIX);
    expect(labels(steps)).toEqual(['1', '2', '3', '4', '5', '6', '1']);
    expect(intervals(steps)).toEqual([0, 2, 4, 5, 7, 9, 0]);
    expect(steps.every((s) => s.playback.chord === null)).toBe(true);
  });

  it('skips unselected degrees and climbs even when saved out of order', () => {
    const steps = introSteps(A_MAJOR, 'degrees', [6, 3, 5]);
    expect(labels(steps)).toEqual(['3', '5', '6', '1']);
    expect(intervals(steps)).toEqual([4, 7, 9, 0]);
  });

  it('plays the root once when only degree 1 is selected', () => {
    expect(labels(introSteps(A_MAJOR, 'degrees', [1]))).toEqual(['1']);
  });

  it('plays I IV V I in the current key for Cadence', () => {
    const steps = introSteps(A_MAJOR, 'cadence', ONE_TO_SIX);
    expect(labels(steps)).toEqual(['I', 'IV', 'V', 'I']);
    expect(steps.map((s) => s.playback)).toEqual([
      { interval: 0, chord: 'major' },
      { interval: 5, chord: 'major' },
      { interval: 7, chord: 'major' },
      { interval: 0, chord: 'major' },
    ]);
    expect(steps.map((s) => s.sounding)).toEqual([
      [1, 3, 5],
      [4, 6, 1],
      [5, 7, 2],
      [1, 3, 5],
    ]);
  });

  it('names a minor cadence i iv V i', () => {
    const steps = introSteps(C_MINOR, 'cadence', ONE_TO_SIX);
    expect(labels(steps)).toEqual(['i', 'iv', 'V', 'i']);
    expect(intervals(steps)).toEqual([0, 5, 7, 0]);
    expect(steps.map((s) => s.playback.chord)).toEqual([
      'minor',
      'minor',
      'major',
      'minor',
    ]);
  });

  it('lights only the root and fifth of the raised-7th V in minor', () => {
    const steps = introSteps(C_MINOR, 'cadence', ONE_TO_SIX);
    expect(steps.map((s) => s.sounding)).toEqual([
      [1, 3, 5],
      [4, 6, 1],
      [5, 2],
      [1, 3, 5],
    ]);
  });
});

describe('intro choice', () => {
  it('defaults to Degrees', () => {
    expect(DEFAULT_INTRO).toBe('degrees');
    expect(INITIAL_STATE.settings.intro).toBe('degrees');
  });

  it('turns Cadence off under the Cadence reference and falls back to Degrees', () => {
    expect(introAvailable('cadence', 'cadence')).toBe(false);
    expect(introAvailable('cadence', 'drone')).toBe(true);
    expect(introAvailable('root', 'cadence')).toBe(true);
    expect(introFor('cadence', 'cadence')).toBe('degrees');
    expect(introFor('cadence', 'drone')).toBe('cadence');
    expect(introFor('root', 'cadence')).toBe('root');
  });
});
