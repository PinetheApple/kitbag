import { DEGREES, type Degree } from '@kitbag/core-plugin-api';

import {
  sessionsPercent,
  type EarHistory,
  type EarSessionRecord,
} from './history.ts';
import type { QuestionKind } from './settings.ts';
import { percentRight } from './summary.ts';

export const MS_PER_DAY = 86_400_000;
export const PROGRESS_WINDOW_DAYS = 28;
export const DAILY_GRAPH_DAYS = 14;
export const COMPARISON_DAYS = 7;
export const WEAK_BELOW_PERCENT = 70;
const WINDOW_MS = PROGRESS_WINDOW_DAYS * MS_PER_DAY;
const ISO_DAY_LENGTH = 10;

export interface DegreeProgress {
  readonly degree: Degree;
  readonly percent: number | null;
  readonly change: number | null;
  readonly weak: boolean;
}

export interface DayPercent {
  readonly day: string;
  readonly percent: number | null;
}

function between(history: EarHistory, from: number, to: number): EarHistory {
  return history.filter((r) => r.startedAt >= from && r.startedAt < to);
}

function currentWindow(history: EarHistory, now: number): EarHistory {
  return between(history, now - WINDOW_MS, now);
}

function previousWindow(history: EarHistory, now: number): EarHistory {
  const start = now - WINDOW_MS;
  return between(history, start - WINDOW_MS, start);
}

function degreePercent(history: EarHistory, degree: Degree): number | null {
  const rows = history.flatMap((r) =>
    r.byDegree.filter((d) => d.degree === degree),
  );
  return percentRight(
    rows.reduce((sum, d) => sum + d.right, 0),
    rows.reduce((sum, d) => sum + d.asked, 0),
  );
}

export function degreeProgress(
  history: EarHistory,
  kind: QuestionKind,
  now: number,
): readonly DegreeProgress[] {
  const ofKind = history.filter((r) => r.kind === kind);
  const current = currentWindow(ofKind, now);
  const previous = previousWindow(ofKind, now);
  return DEGREES.map((degree) => {
    const percent = degreePercent(current, degree);
    const before = degreePercent(previous, degree);
    const change =
      percent === null || before === null ? null : percent - before;
    return {
      degree,
      percent,
      change,
      weak: percent !== null && percent < WEAK_BELOW_PERCENT,
    };
  });
}

export function weakestDegrees(
  rows: readonly DegreeProgress[],
): readonly Degree[] {
  return rows.filter((row) => row.weak).map((row) => row.degree);
}

export function mostHeardAs(
  history: EarHistory,
  kind: QuestionKind,
  degree: Degree,
  now: number,
): Degree | null {
  const counts = new Map<Degree, number>();
  for (const record of currentWindow(history, now)) {
    if (record.kind !== kind) continue;
    for (const c of record.confusions.filter((x) => x.degree === degree)) {
      counts.set(c.heardAs, (counts.get(c.heardAs) ?? 0) + c.count);
    }
  }
  const [top] = [...counts].sort(([a, x], [b, y]) => y - x || a - b);
  return top?.[0] ?? null;
}

export function windowPercent(history: EarHistory, now: number): number | null {
  return sessionsPercent(currentWindow(history, now));
}

export function sessionPercents(
  history: EarHistory,
  now: number,
): readonly number[] {
  return [...currentWindow(history, now)]
    .sort((a, b) => a.startedAt - b.startedAt)
    .flatMap((r) => percentRight(r.right, r.asked) ?? []);
}

function graphDays(today: string): readonly string[] {
  const todayUtc = Date.parse(today);
  if (Number.isNaN(todayUtc)) throw new Error(`Not an ISO day: ${today}`);
  return Array.from({ length: DAILY_GRAPH_DAYS }, (_, i) =>
    new Date(todayUtc - (DAILY_GRAPH_DAYS - 1 - i) * MS_PER_DAY)
      .toISOString()
      .slice(0, ISO_DAY_LENGTH),
  );
}

export function dailyPercents(
  history: EarHistory,
  today: string,
  dayOf: (ms: number) => string,
): readonly DayPercent[] {
  return graphDays(today).map((day) => ({
    day,
    percent: sessionsPercent(history.filter((r) => dayOf(r.startedAt) === day)),
  }));
}

export function weekBeforePercent(
  history: EarHistory,
  record: EarSessionRecord,
): number | null {
  const from = record.startedAt - COMPARISON_DAYS * MS_PER_DAY;
  return sessionsPercent(between(history, from, record.startedAt));
}
