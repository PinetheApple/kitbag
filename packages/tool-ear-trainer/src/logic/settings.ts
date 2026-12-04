import type { Degree, Key } from '@kitbag/core-theory';

export const QUESTION_KINDS = ['notes', 'chords'] as const;
export type QuestionKind = (typeof QUESTION_KINDS)[number];

export const REFERENCES = ['drone', 'cadence'] as const;
export type Reference = (typeof REFERENCES)[number];

export const INTROS = ['root', 'degrees', 'cadence'] as const;
export type Intro = (typeof INTROS)[number];

export const LABEL_STYLES = ['numbers', 'solfege'] as const;
export type LabelStyle = (typeof LABEL_STYLES)[number];

export const OPEN_SESSION = 'open';
export const SHORT_SESSION_QUESTIONS = 20;
export const LONG_SESSION_QUESTIONS = 50;
export type SessionLength =
  | typeof OPEN_SESSION
  | typeof SHORT_SESSION_QUESTIONS
  | typeof LONG_SESSION_QUESTIONS;
export const SESSION_LENGTHS: readonly SessionLength[] = [
  OPEN_SESSION,
  SHORT_SESSION_QUESTIONS,
  LONG_SESSION_QUESTIONS,
];

export const AUTO_ADVANCE_MS = 1000;

export interface EarSettings {
  readonly key: Key;
  readonly reference: Reference;
  readonly kind: QuestionKind;
  readonly degrees: readonly Degree[];
  readonly labels: LabelStyle;
  readonly length: SessionLength;
  readonly intro: Intro;
}

export type DroneAvailability = 'on' | 'off' | 'missing';

export function effectiveReference(
  chosen: Reference,
  drone: DroneAvailability,
): Reference {
  return drone === 'on' ? chosen : 'cadence';
}

export function toggleDegree(
  degrees: readonly Degree[],
  degree: Degree,
): readonly Degree[] {
  if (!degrees.includes(degree)) {
    return [...degrees, degree].sort((a, b) => a - b);
  }
  return degrees.length > 1 ? degrees.filter((d) => d !== degree) : degrees;
}

export function isComplete(asked: number, length: SessionLength): boolean {
  return length !== OPEN_SESSION && asked >= length;
}
