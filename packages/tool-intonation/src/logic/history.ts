import type { BandCents } from './bands.ts';
import { earSummary, type EarSession } from './earSession.ts';
import { holdSummary, type HoldSession } from './holdSession.ts';
import { ratioOrNull } from './stats.ts';

export type IntonationMode = 'singOrPlay' | 'tuneByEar';

export interface IntonationTarget {
  readonly intervalIndex: number;
  readonly rootMidi: number;
}

export interface SessionMeta {
  readonly id: string;
  readonly startedAtMs: number;
  readonly target: IntonationTarget;
}

interface RecordBase extends SessionMeta {
  readonly bestBand: BandCents;
  readonly leanCents: number | null;
}

export interface HoldSessionRecord extends RecordBase {
  readonly mode: 'singOrPlay';
  readonly sessionSeconds: number;
  readonly inBandSeconds: number;
  readonly pitchedSeconds: number;
  readonly longestHoldSeconds: number;
  readonly cleanHolds: number;
}

export interface EarSessionRecord extends RecordBase {
  readonly mode: 'tuneByEar';
  readonly answered: number;
  readonly inBandCount: number;
  readonly score: number;
  readonly averageMissCents: number;
  readonly bestStreak: number;
}

export type IntonationSessionRecord = HoldSessionRecord | EarSessionRecord;

export type IntonationHistory = readonly IntonationSessionRecord[];

export const MAX_HISTORY_SESSIONS = 30;

export function holdRecord(
  session: HoldSession,
  meta: SessionMeta,
): HoldSessionRecord | null {
  if (session.sessionSeconds === 0) return null;
  const summary = holdSummary(session);
  return {
    ...meta,
    mode: 'singOrPlay',
    bestBand: summary.bandReached,
    leanCents: summary.leanCents,
    sessionSeconds: summary.sessionSeconds,
    inBandSeconds: summary.inBandSeconds,
    pitchedSeconds: summary.pitchedSeconds,
    longestHoldSeconds: summary.longestHoldSeconds,
    cleanHolds: summary.cleanHolds,
  };
}

export function earRecord(
  session: EarSession,
  meta: SessionMeta,
): EarSessionRecord | null {
  if (session.answered === 0) return null;
  const summary = earSummary(session);
  return {
    ...meta,
    mode: 'tuneByEar',
    bestBand: summary.bandReached,
    leanCents: summary.leanCents,
    answered: summary.answered,
    inBandCount: summary.inBandCount,
    score: summary.score,
    averageMissCents: session.absMissSum / session.answered,
    bestStreak: summary.bestStreak,
  };
}

export function nextSessionStart(previous: number, now: number): number {
  return Math.max(now, previous + 1);
}

export function addSession(
  history: IntonationHistory,
  record: IntonationSessionRecord,
): IntonationHistory {
  return [...removeSession(history, record.id), record]
    .sort((a, b) => b.startedAtMs - a.startedAtMs)
    .slice(0, MAX_HISTORY_SESSIONS);
}

export function removeSession(
  history: IntonationHistory,
  id: string,
): IntonationHistory {
  return history.filter((record) => record.id !== id);
}

export function inBandRatio(record: IntonationSessionRecord): number | null {
  return record.mode === 'singOrPlay'
    ? ratioOrNull(record.inBandSeconds, record.sessionSeconds)
    : ratioOrNull(record.inBandCount, record.answered);
}
