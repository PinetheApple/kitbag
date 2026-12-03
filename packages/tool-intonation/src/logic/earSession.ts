import {
  DEFAULT_START_BAND,
  isInBand,
  nextBand,
  tighterOf,
  type BandCents,
} from './bands.ts';
import { closenessScore } from './score.ts';
import { leanOfMean, ratioOrNull, type Lean } from './stats.ts';

export const IN_A_ROW_TO_TIGHTEN = 3;
const SHORT_SESSION_ANSWERS = 10;
const LONG_SESSION_ANSWERS = 20;
export const ANSWER_LIMITS = [
  SHORT_SESSION_ANSWERS,
  LONG_SESSION_ANSWERS,
] as const;

export type AnswerLimit = 'open' | (typeof ANSWER_LIMITS)[number];

export interface EarAnswer {
  readonly missCents: number;
  readonly band: BandCents;
  readonly inBand: boolean;
  readonly score: number;
}

export interface EarSession {
  readonly limit: AnswerLimit;
  readonly band: BandCents;
  readonly bandReached: BandCents;
  readonly streak: number;
  readonly bestStreak: number;
  readonly score: number;
  readonly answered: number;
  readonly inBandCount: number;
  readonly absMissSum: number;
  readonly signedMissSum: number;
  readonly last: EarAnswer | null;
}

export interface EarSummary {
  readonly answered: number;
  readonly inBandCount: number;
  readonly accuracy: number | null;
  readonly score: number;
  readonly averageMissCents: number | null;
  readonly leanCents: number | null;
  readonly lean: Lean | null;
  readonly bandReached: BandCents;
  readonly bestStreak: number;
}

export function startEarSession(
  band: BandCents = DEFAULT_START_BAND,
  limit: AnswerLimit = 'open',
): EarSession {
  return {
    limit,
    band,
    bandReached: band,
    streak: 0,
    bestStreak: 0,
    score: 0,
    answered: 0,
    inBandCount: 0,
    absMissSum: 0,
    signedMissSum: 0,
    last: null,
  };
}

export function isEarSessionDone(session: EarSession): boolean {
  return session.limit !== 'open' && session.answered >= session.limit;
}

function judge(missCents: number, band: BandCents): EarAnswer {
  const inBand = isInBand(missCents, band);
  return { missCents, band, inBand, score: closenessScore(missCents, band) };
}

export function answerEar(session: EarSession, missCents: number): EarSession {
  if (isEarSessionDone(session)) return session;
  const answer = judge(missCents, session.band);
  const streak = answer.inBand ? session.streak + 1 : 0;
  const tightens = answer.inBand && streak % IN_A_ROW_TO_TIGHTEN === 0;
  return {
    ...session,
    band: tightens ? nextBand(session.band) : session.band,
    bandReached: answer.inBand
      ? tighterOf(session.bandReached, session.band)
      : session.bandReached,
    streak,
    bestStreak: Math.max(session.bestStreak, streak),
    score: session.score + answer.score,
    answered: session.answered + 1,
    inBandCount: session.inBandCount + (answer.inBand ? 1 : 0),
    absMissSum: session.absMissSum + Math.abs(missCents),
    signedMissSum: session.signedMissSum + missCents,
    last: answer,
  };
}

export function earSummary(session: EarSession): EarSummary {
  const { signedMissSum, answered } = session;
  return {
    answered: session.answered,
    inBandCount: session.inBandCount,
    accuracy: ratioOrNull(session.inBandCount, session.answered),
    score: session.score,
    averageMissCents: ratioOrNull(session.absMissSum, session.answered),
    leanCents: ratioOrNull(signedMissSum, answered),
    lean: leanOfMean(signedMissSum, answered),
    bandReached: session.bandReached,
    bestStreak: session.bestStreak,
  };
}
