import type { Degree } from '@kitbag/core-plugin-api';

import { isComplete, type EarSettings } from './settings.ts';
import { EMPTY_TALLY, scoreAnswer, type Tally } from './tally.ts';

export type Rng = () => number;

export type Phase = 'idle' | 'asking' | 'right' | 'wrong' | 'done';

export interface EarSession {
  readonly settings: EarSettings;
  readonly phase: Phase;
  readonly question: Degree | null;
  readonly questionNumber: number;
  readonly answer: Degree | null;
  readonly tally: Tally;
}

export function pickDegree(degrees: readonly Degree[], rng: Rng): Degree {
  const degree =
    degrees[Math.min(Math.floor(rng() * degrees.length), degrees.length - 1)];
  if (degree === undefined) throw new Error('No degrees in play');
  return degree;
}

export function idleSession(settings: EarSettings): EarSession {
  return {
    settings,
    phase: 'idle',
    question: null,
    questionNumber: 0,
    answer: null,
    tally: EMPTY_TALLY,
  };
}

function ask(session: EarSession, rng: Rng): EarSession {
  return {
    ...session,
    phase: 'asking',
    question: pickDegree(session.settings.degrees, rng),
    questionNumber: session.questionNumber + 1,
    answer: null,
  };
}

export function startSession(session: EarSession, rng: Rng): EarSession {
  return session.phase === 'idle' ? ask(session, rng) : session;
}

export function answerQuestion(
  session: EarSession,
  answer: Degree,
): EarSession {
  if (session.phase !== 'asking' || session.question === null) return session;
  return {
    ...session,
    phase: answer === session.question ? 'right' : 'wrong',
    answer,
    tally: scoreAnswer(session.tally, session.question, answer),
  };
}

export function advance(session: EarSession, rng: Rng): EarSession {
  if (session.phase !== 'right' && session.phase !== 'wrong') return session;
  if (isComplete(session.tally.asked, session.settings.length)) {
    return { ...session, phase: 'done' };
  }
  return ask(session, rng);
}

export function endSession(session: EarSession): EarSession {
  return { ...session, phase: 'done' };
}

export function replayOrder(session: EarSession): readonly Degree[] {
  if (session.question === null) return [];
  if (session.phase === 'wrong' && session.answer !== null) {
    return [session.answer, session.question];
  }
  return [session.question];
}
