import type { EarSession } from './session.ts';
import type { EarSettings } from './settings.ts';
import { percentRight } from './summary.ts';
import type { Confusion, DegreeTally } from './tally.ts';

export interface EarSessionRecord extends Omit<EarSettings, 'intro'> {
  readonly id: string;
  readonly startedAt: number;
  readonly endedAt: number;
  readonly asked: number;
  readonly right: number;
  readonly bestStreak: number;
  readonly byDegree: readonly DegreeTally[];
  readonly confusions: readonly Confusion[];
}

export type EarHistory = readonly EarSessionRecord[];

export const MAX_HISTORY_SESSIONS = 30;

export interface RecordTimes {
  readonly id: string;
  readonly startedAt: number;
  readonly endedAt: number;
}

export interface HistoryTotals {
  readonly sessions: number;
  readonly percent: number | null;
  readonly bestStreak: number;
}

export interface DayGroup {
  readonly day: string;
  readonly sessions: EarHistory;
  readonly questions: number;
}

export function toRecord(
  session: EarSession,
  times: RecordTimes,
): EarSessionRecord | null {
  const { asked, right, bestStreak, byDegree, confusions } = session.tally;
  if (asked === 0) return null;
  const { key, reference, kind, degrees, labels, length } = session.settings;
  return {
    key,
    reference,
    kind,
    degrees,
    labels,
    length,
    ...times,
    asked,
    right,
    bestStreak,
    byDegree,
    confusions,
  };
}

export function addSession(
  history: EarHistory,
  record: EarSessionRecord,
): EarHistory {
  return [...history.filter((r) => r.id !== record.id), record]
    .sort((a, b) => b.startedAt - a.startedAt)
    .slice(0, MAX_HISTORY_SESSIONS);
}

export function removeSession(
  history: EarHistory,
  id: string,
): { readonly history: EarHistory; readonly removed: EarSessionRecord | null } {
  const removed = history.find((r) => r.id === id) ?? null;
  return { history: history.filter((r) => r.id !== id), removed };
}

export function sumAsked(history: EarHistory): number {
  return history.reduce((sum, r) => sum + r.asked, 0);
}

export function sessionsPercent(history: EarHistory): number | null {
  return percentRight(
    history.reduce((sum, r) => sum + r.right, 0),
    sumAsked(history),
  );
}

export function historyTotals(history: EarHistory): HistoryTotals {
  return {
    sessions: history.length,
    percent: sessionsPercent(history),
    bestStreak: history.reduce((best, r) => Math.max(best, r.bestStreak), 0),
  };
}

export function groupByDay(
  history: EarHistory,
  dayOf: (ms: number) => string,
): readonly DayGroup[] {
  const groups = new Map<string, EarSessionRecord[]>();
  for (const record of history) {
    const day = dayOf(record.startedAt);
    groups.set(day, [...(groups.get(day) ?? []), record]);
  }
  return [...groups].map(([day, sessions]) => ({
    day,
    sessions,
    questions: sumAsked(sessions),
  }));
}
