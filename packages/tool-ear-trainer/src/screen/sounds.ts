import type { ToneConstants } from '@kitbag/core-plugin-api';
import type { Degree, Key } from '@kitbag/core-theory';

import {
  cadencePlayback,
  playbackFor,
  type Playback,
} from '../logic/playback.ts';
import type { QuestionKind } from '../logic/settings.ts';

export const NOTE_MS = 1000;
export const REPLAY_GAP_MS = 300;
export const CADENCE_CHORD_MS = 700;
export const CADENCE_STEP_MS = 800;
export const AFTER_CADENCE_MS = 400;
export const DRONE_LEAD_MS = 800;
export const INTRO_STEP_MS = 600;
export const INTRO_NOTE_MS = 500;
export const AFTER_INTRO_MS = 400;

export interface Sound {
  readonly interval: number;
  readonly voicing: number;
  readonly atMs: number;
  readonly lengthMs: number;
}

export interface Cue {
  readonly cadence: boolean;
  readonly leadMs: number;
  readonly intro?: readonly Playback[];
}

export type Voicings = ToneConstants['voicings'];

function soundOf(
  playback: Playback,
  voicings: Voicings,
  atMs: number,
  lengthMs: number,
): Sound {
  const voicing =
    playback.chord === null ? voicings.root : voicings[playback.chord];
  return { interval: playback.interval, voicing, atMs, lengthMs };
}

export function introStepMs(leadMs: number, step: number): number {
  return leadMs + step * INTRO_STEP_MS;
}

export function introLastNoteEndMs(leadMs: number, steps: number): number {
  return introStepMs(leadMs, steps - 1) + INTRO_NOTE_MS;
}

export function introEndMs(leadMs: number, steps: number): number {
  return introStepMs(leadMs, steps) + AFTER_INTRO_MS;
}

function introSounds(
  intro: readonly Playback[],
  voicings: Voicings,
  leadMs: number,
): readonly Sound[] {
  return intro.map((playback, step) =>
    soundOf(playback, voicings, introStepMs(leadMs, step), INTRO_NOTE_MS),
  );
}

function cadenceSounds(
  key: Key,
  voicings: Voicings,
  startMs: number,
): readonly Sound[] {
  return cadencePlayback(key).map((playback, step) =>
    soundOf(
      playback,
      voicings,
      startMs + step * CADENCE_STEP_MS,
      CADENCE_CHORD_MS,
    ),
  );
}

function degreeSounds(
  key: Key,
  kind: QuestionKind,
  degrees: readonly Degree[],
  voicings: Voicings,
  startMs: number,
): readonly Sound[] {
  return degrees.map((degree, step) =>
    soundOf(
      playbackFor(key, kind, degree),
      voicings,
      startMs + step * (NOTE_MS + REPLAY_GAP_MS),
      NOTE_MS,
    ),
  );
}

export function questionSounds(
  key: Key,
  kind: QuestionKind,
  degrees: readonly Degree[],
  voicings: Voicings,
  cue: Cue,
): readonly Sound[] {
  const intro = cue.intro ?? [];
  const lead = introSounds(intro, voicings, cue.leadMs);
  const afterIntroMs =
    intro.length === 0 ? cue.leadMs : introEndMs(cue.leadMs, intro.length);
  if (!cue.cadence) {
    return [
      ...lead,
      ...degreeSounds(key, kind, degrees, voicings, afterIntroMs),
    ];
  }
  const cadence = cadenceSounds(key, voicings, afterIntroMs);
  const questionMs =
    afterIntroMs + cadence.length * CADENCE_STEP_MS + AFTER_CADENCE_MS;
  return [
    ...lead,
    ...cadence,
    ...degreeSounds(key, kind, degrees, voicings, questionMs),
  ];
}
