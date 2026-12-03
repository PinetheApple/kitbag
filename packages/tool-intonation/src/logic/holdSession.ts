import { SECONDS_PER_MINUTE } from '@kitbag/core-db/src/units';

import {
  DEFAULT_START_BAND,
  isInBand,
  isTopBand,
  nextBand,
  tighterOf,
  type BandCents,
} from './bands.ts';
import { leanOfMean, ratioOrNull, type Lean } from './stats.ts';

const SHORT_HOLD_SECONDS = 2;
const MIDDLE_HOLD_SECONDS = 3;
const LONG_HOLD_SECONDS = 5;
const SHORT_SESSION_MINUTES = 2;
const LONG_SESSION_MINUTES = 5;
export const HOLD_GRACE_MS = 150;
const MS_PER_SECOND = 1000;
const HOLD_GRACE_SECONDS = HOLD_GRACE_MS / MS_PER_SECOND;

export const HOLD_SECONDS_OPTIONS = [
  SHORT_HOLD_SECONDS,
  MIDDLE_HOLD_SECONDS,
  LONG_HOLD_SECONDS,
] as const;
export const DEFAULT_HOLD_SECONDS: HoldSeconds = MIDDLE_HOLD_SECONDS;
export const SESSION_MINUTES_OPTIONS = [
  SHORT_SESSION_MINUTES,
  LONG_SESSION_MINUTES,
] as const;

export type HoldSeconds = (typeof HOLD_SECONDS_OPTIONS)[number];
export type SessionMinutes = 'open' | (typeof SESSION_MINUTES_OPTIONS)[number];

export interface PitchSample {
  readonly centsFromPure: number | null;
  readonly dtSeconds: number;
}

export interface HoldSession {
  readonly limit: SessionMinutes;
  readonly holdSeconds: HoldSeconds;
  readonly band: BandCents;
  readonly bandReached: BandCents;
  readonly holdProgressSeconds: number;
  readonly outOfBandSeconds: number;
  readonly inBandRunSeconds: number;
  readonly longestHoldSeconds: number;
  readonly inBandSeconds: number;
  readonly sessionSeconds: number;
  readonly pitchedSeconds: number;
  readonly signedCentsSeconds: number;
  readonly cleanHolds: number;
}

export interface HoldSummary {
  readonly sessionSeconds: number;
  readonly inBandSeconds: number;
  readonly inBandRatio: number | null;
  readonly bandReached: BandCents;
  readonly cleanHolds: number;
  readonly longestHoldSeconds: number;
  readonly pitchedSeconds: number;
  readonly leanCents: number | null;
  readonly lean: Lean | null;
}

export interface HoldOptions {
  readonly band?: BandCents;
  readonly holdSeconds?: HoldSeconds;
  readonly limit?: SessionMinutes;
}

export function startHoldSession(options: HoldOptions = {}): HoldSession {
  const band = options.band ?? DEFAULT_START_BAND;
  return {
    limit: options.limit ?? 'open',
    holdSeconds: options.holdSeconds ?? DEFAULT_HOLD_SECONDS,
    band,
    bandReached: band,
    holdProgressSeconds: 0,
    outOfBandSeconds: 0,
    inBandRunSeconds: 0,
    longestHoldSeconds: 0,
    inBandSeconds: 0,
    sessionSeconds: 0,
    pitchedSeconds: 0,
    signedCentsSeconds: 0,
    cleanHolds: 0,
  };
}

function limitSeconds(session: HoldSession): number {
  'worklet';
  return session.limit === 'open'
    ? Number.POSITIVE_INFINITY
    : session.limit * SECONDS_PER_MINUTE;
}

export function isHoldSessionDone(session: HoldSession): boolean {
  'worklet';
  return session.sessionSeconds >= limitSeconds(session);
}

function usableSeconds(session: HoldSession, dtSeconds: number): number | null {
  'worklet';
  if (!Number.isFinite(dtSeconds) || dtSeconds <= 0) return null;
  const left = limitSeconds(session) - session.sessionSeconds;
  return left > 0 ? Math.min(dtSeconds, left) : null;
}

function nextRunSeconds(
  runSeconds: number,
  inBand: boolean,
  dt: number,
  outOfBandSeconds: number,
): number {
  'worklet';
  if (inBand) return runSeconds + dt;
  return outOfBandSeconds < HOLD_GRACE_SECONDS ? runSeconds : 0;
}

function advanceHold(
  session: HoldSession,
  holdProgressSeconds: number,
): HoldSession {
  'worklet';
  if (holdProgressSeconds < session.holdSeconds)
    return { ...session, holdProgressSeconds };
  return {
    ...session,
    holdProgressSeconds: 0,
    outOfBandSeconds: 0,
    band: nextBand(session.band),
    cleanHolds: session.cleanHolds + (isTopBand(session.band) ? 1 : 0),
  };
}

export function accumulateHold(
  session: HoldSession,
  sample: PitchSample,
): HoldSession {
  'worklet';
  const dt = usableSeconds(session, sample.dtSeconds);
  if (dt === null) return session;
  const cents = sample.centsFromPure;
  const inBand = cents !== null && isInBand(cents, session.band);
  const outOfBandSeconds = inBand ? 0 : session.outOfBandSeconds + dt;
  const inBandRunSeconds = nextRunSeconds(
    session.inBandRunSeconds,
    inBand,
    dt,
    outOfBandSeconds,
  );
  const counted: HoldSession = {
    ...session,
    bandReached: inBand
      ? tighterOf(session.bandReached, session.band)
      : session.bandReached,
    outOfBandSeconds,
    inBandRunSeconds,
    longestHoldSeconds: Math.max(session.longestHoldSeconds, inBandRunSeconds),
    inBandSeconds: session.inBandSeconds + (inBand ? dt : 0),
    sessionSeconds: session.sessionSeconds + dt,
    pitchedSeconds: session.pitchedSeconds + (cents === null ? 0 : dt),
    signedCentsSeconds: session.signedCentsSeconds + (cents ?? 0) * dt,
  };
  return advanceHold(
    counted,
    nextRunSeconds(session.holdProgressSeconds, inBand, dt, outOfBandSeconds),
  );
}

export function holdSummary(session: HoldSession): HoldSummary {
  const { signedCentsSeconds, pitchedSeconds } = session;
  return {
    sessionSeconds: session.sessionSeconds,
    inBandSeconds: session.inBandSeconds,
    inBandRatio: ratioOrNull(session.inBandSeconds, session.sessionSeconds),
    bandReached: session.bandReached,
    cleanHolds: session.cleanHolds,
    longestHoldSeconds: session.longestHoldSeconds,
    pitchedSeconds,
    leanCents: ratioOrNull(signedCentsSeconds, pitchedSeconds),
    lean: leanOfMean(signedCentsSeconds, pitchedSeconds),
  };
}
