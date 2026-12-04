import type { DroneAbsence } from '@kitbag/core-plugin-api';
import { keyName, type Degree, type Key } from '@kitbag/core-theory';

import type { EarHistory } from '../logic/history.ts';
import {
  introDegrees,
  introSteps,
  onlyTonic,
  type IntroStep,
} from '../logic/intro.ts';
import { degreesText } from '../logic/labels.ts';
import { TONIC } from '../logic/playback.ts';
import {
  OPEN_SESSION,
  SHORT_SESSION_QUESTIONS,
  type EarSettings,
  type Intro,
  type QuestionKind,
  type Reference,
  type SessionLength,
} from '../logic/settings.ts';
import { percentRight } from '../logic/summary.ts';
import type { Confusion } from '../logic/tally.ts';

const SEP = ' · ';
const ONCE = 1;
const TWICE = 2;
const STEP_DASH = '–';

const SINGULAR: Readonly<Record<QuestionKind, string>> = {
  notes: 'note',
  chords: 'chord',
};

export const TITLE = 'Ear trainer';
export const IDLE_HEADLINE = 'Name the degree';
export const QUESTION_HEADLINE = 'Which degree?';
export const HEAR_AGAIN = 'Hear again';
export const RIGHT_LABEL = 'Right';
export const STREAK_LABEL = 'Streak';
export const SUMMARY_TITLE = 'Session done';
export const SAVED_NOTE = 'Saved on this phone.';
export const RESULT_WORDS = { right: 'right', wrong: 'wrong' } as const;
export const SOUNDING = 'sounding' as const;
const CARD_STATE_WORDS = {
  playing: 'playing',
  off: 'off',
  intro: 'intro',
} as const;
const INTRO_CAPTION = 'INTRO';
const ROOT_CAPTION = 'ROOT';
const DEGREES_CAPTION = 'DEGREES';
const CADENCE_CAPTION = 'CADENCE';
const THEN_CAPTION = ', THEN';
export const INTRO_HEADLINE = 'Hear the key';
export const SKIP_INTRO = 'Skip intro';
export const PLAY_INTRO_AGAIN = 'Play intro again';
export const SESSION_INTRO_LABEL = 'Session intro';
export const CADENCE_INTRO_OFF =
  'Cadence is off while the reference is Cadence: each question already starts with one.';
export const ROOT_INTRO_HINT = 'The root once, then the first question.';
export const INSTRUMENT_LABEL = 'Instrument';
export const INSTRUMENT_HINT =
  'Shared with Drone and the Intonation trainer. Tap one to hear the root.';

export interface DroneAbsentCopy {
  readonly title: string;
  readonly body: string;
  readonly action: string;
}

export const DRONE_ABSENT: Readonly<Record<DroneAbsence, DroneAbsentCopy>> = {
  switchedOff: {
    title: 'Drone is off',
    body: 'Each question starts with a cadence instead. Turn on Drone to hear questions over a held root.',
    action: 'Turn on Drone',
  },
  notInstalled: {
    title: 'Drone is not installed',
    body: 'Each question starts with a cadence instead. Install Drone to hear questions over a held root.',
    action: 'Install Drone',
  },
};

export function exerciseTitle(settings: EarSettings): string {
  return `${keyName(settings.key)}${SEP}${settings.kind}`;
}

export interface CardState {
  readonly droneNote: string;
  readonly droneOn: boolean;
  readonly instrument: string;
  readonly introducing: boolean;
}

function cardStateWord({ droneOn, introducing }: CardState): string {
  if (introducing) return CARD_STATE_WORDS.intro;
  return droneOn ? CARD_STATE_WORDS.playing : CARD_STATE_WORDS.off;
}

export function exerciseSubtitle(
  reference: Reference,
  settings: EarSettings,
  card: CardState,
): string {
  const degrees = `degrees ${degreesText(settings.degrees)}`;
  if (reference === 'cadence')
    return ['Cadence', card.instrument, degrees].join(SEP);
  return [
    `Drone on ${card.droneNote}`,
    card.instrument,
    degrees,
    cardStateWord(card),
  ].join(SEP);
}

export function idleIntro(
  reference: Reference,
  kind: QuestionKind,
  key: Key,
): string {
  const tap = `Tap its degree in ${keyName(key)}.`;
  if (reference === 'cadence') {
    return `A cadence sets the key, then a ${SINGULAR[kind]} plays. ${tap}`;
  }
  return `A ${SINGULAR[kind]} plays over the drone. ${tap}`;
}

export function startHint(reference: Reference, kind: QuestionKind): string {
  const first = `the first ${SINGULAR[kind]}.`;
  return reference === 'cadence'
    ? `Plays the intro, a cadence, then ${first}`
    : `Plays the drone, the intro, then ${first}`;
}

function stepsText(steps: readonly IntroStep[]): string {
  return steps.map((step) => step.label).join(STEP_DASH);
}

function degreesCaption(degrees: readonly Degree[]): string {
  const up = introDegrees(degrees);
  const text = `${DEGREES_CAPTION} ${degreesText(up)}`;
  return onlyTonic(up) ? text : `${text}${THEN_CAPTION} ${String(TONIC)}`;
}

function introCaptionBody(
  kind: Intro,
  degrees: readonly Degree[],
  steps: readonly IntroStep[],
): string {
  if (kind === 'root') return ROOT_CAPTION;
  if (kind === 'cadence') return `${CADENCE_CAPTION} ${stepsText(steps)}`;
  return degreesCaption(degrees);
}

export function introCaption(
  kind: Intro,
  degrees: readonly Degree[],
  steps: readonly IntroStep[],
): string {
  return `${INTRO_CAPTION}${SEP}${introCaptionBody(kind, degrees, steps)}`;
}

export function introHint(settings: EarSettings, reference: Reference): string {
  if (reference === 'cadence') return CADENCE_INTRO_OFF;
  if (settings.intro === 'cadence') {
    const cadence = stepsText(introSteps(settings.key, 'cadence', []));
    return `${cadence} in ${keyName(settings.key)}, then the first question.`;
  }
  const up = introDegrees(settings.degrees);
  if (settings.intro === 'root' || onlyTonic(up)) return ROOT_INTRO_HINT;
  return `Degrees ${up.join(' ')} up the scale, then the root.`;
}

export function questionCaption(questionNumber: number): string {
  return `QUESTION ${String(questionNumber)}${SEP}LISTEN`;
}

export function rightCaption(name: string): string {
  return `${name}${SEP}RIGHT`;
}

export function wrongCaption(
  label: string,
  name: string,
  answered: string,
): string {
  return `IT WAS ${label} (${name})${SEP}NOT ${answered}`;
}

export function replayHint(
  answered: string,
  label: string,
  reference: Reference,
): string {
  const over = reference === 'drone' ? ', over the drone' : '';
  return `Playing ${answered}, then ${label}${over}.`;
}

export function rightValue(right: number, asked: number): string {
  return `${String(right)} of ${String(asked)}`;
}

export function streakValue(streak: number, best: number): string {
  return `${String(streak)}${SEP}best ${String(best)}`;
}

export function summaryDetail(percent: number | null, best: number): string {
  return `${String(percent ?? 0)}% right${SEP}best streak ${String(best)}`;
}

function timesWord(count: number): string {
  if (count === ONCE) return 'once';
  if (count === TWICE) return 'twice';
  return `${String(count)} times`;
}

export function missedText(
  confusion: Confusion,
  label: (degree: Degree) => string,
): string {
  return `${label(confusion.degree)} heard as ${label(confusion.heardAs)}, ${timesWord(confusion.count)}`;
}

export function savedNote(
  percent: number | null,
  weekBefore: number | null,
): string {
  if (percent === null || weekBefore === null) return SAVED_NOTE;
  if (percent > weekBefore) {
    return `${SAVED_NOTE} Up from ${String(weekBefore)}% last week.`;
  }
  if (percent < weekBefore) {
    return `${SAVED_NOTE} Down from ${String(weekBefore)}% last week.`;
  }
  return `${SAVED_NOTE} Same as last week.`;
}

export function lengthLabel(length: SessionLength): string {
  if (length === OPEN_SESSION) return 'Open';
  return length === SHORT_SESSION_QUESTIONS
    ? `${String(length)} questions`
    : String(length);
}

export function lastSessionText(history: EarHistory): string | null {
  const last = history.reduce<EarHistory[number] | undefined>(
    (latest, record) =>
      latest === undefined || record.startedAt > latest.startedAt
        ? record
        : latest,
    undefined,
  );
  if (last === undefined) return null;
  const percent = percentRight(last.right, last.asked);
  if (percent === null) return null;
  return `${keyName(last.key)}${SEP}${String(percent)}% last time`;
}
