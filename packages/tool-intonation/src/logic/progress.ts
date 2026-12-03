import { tighterOf, type BandCents } from './bands.ts';
import {
  inBandRatio,
  type HoldSessionRecord,
  type IntonationHistory,
  type IntonationMode,
  type IntonationTarget,
} from './history.ts';
import { ratioOrNull } from './stats.ts';

export const PROGRESS_WINDOW_DAYS = 28;
const MS_PER_DAY = 86_400_000;

export interface HistoryTotals {
  readonly sessions: number;
  readonly inBandSeconds: number;
  readonly bestBand: BandCents | null;
}

export interface IntervalProgress {
  readonly intervalIndex: number;
  readonly inBandRatio: number | null;
  readonly bestBand: BandCents | null;
  readonly leanCents: number | null;
}

export interface DayInBand {
  readonly day: string;
  readonly inBandSeconds: number;
}

function holdRecords(history: IntonationHistory): HoldSessionRecord[] {
  return history.filter(
    (record): record is HoldSessionRecord => record.mode === 'singOrPlay',
  );
}

type RatedProgress = IntervalProgress & { readonly inBandRatio: number };

function isRated(item: IntervalProgress): item is RatedProgress {
  return item.inBandRatio !== null;
}

function tightestOf(bands: readonly BandCents[]): BandCents | null {
  return bands.length > 0 ? bands.reduce(tighterOf) : null;
}

function pooledRatio(records: readonly HoldSessionRecord[]): number | null {
  const sum = (pick: (r: HoldSessionRecord) => number) =>
    records.reduce((total, record) => total + pick(record), 0);
  return ratioOrNull(
    sum((r) => r.inBandSeconds),
    sum((r) => r.sessionSeconds),
  );
}

export function historyTotals(history: IntonationHistory): HistoryTotals {
  return {
    sessions: history.length,
    inBandSeconds: holdRecords(history).reduce(
      (total, record) => total + record.inBandSeconds,
      0,
    ),
    bestBand: tightestOf(history.map((record) => record.bestBand)),
  };
}

export function bestRatioForTarget(
  history: IntonationHistory,
  mode: IntonationMode,
  target: IntonationTarget,
): number | null {
  const ratios = history
    .filter(
      (record) =>
        record.mode === mode &&
        record.target.intervalIndex === target.intervalIndex &&
        record.target.rootMidi === target.rootMidi,
    )
    .map(inBandRatio)
    .filter((ratio): ratio is number => ratio !== null);
  return ratios.length > 0 ? Math.max(...ratios) : null;
}

export function bestBandForTarget(
  history: IntonationHistory,
  target: IntonationTarget,
): BandCents | null {
  return tightestOf(
    history
      .filter(
        (record) =>
          record.target.intervalIndex === target.intervalIndex &&
          record.target.rootMidi === target.rootMidi,
      )
      .map((record) => record.bestBand),
  );
}

function leanOfRecords(records: readonly HoldSessionRecord[]): number | null {
  let signedSum = 0;
  let pitched = 0;
  for (const record of records) {
    if (record.leanCents === null) continue;
    signedSum += record.leanCents * record.pitchedSeconds;
    pitched += record.pitchedSeconds;
  }
  return ratioOrNull(signedSum, pitched);
}

export function intervalProgress(
  history: IntonationHistory,
): IntervalProgress[] {
  const byInterval = new Map<number, HoldSessionRecord[]>();
  for (const record of holdRecords(history)) {
    const key = record.target.intervalIndex;
    byInterval.set(key, [...(byInterval.get(key) ?? []), record]);
  }
  return [...byInterval].map(([intervalIndex, records]) => ({
    intervalIndex,
    inBandRatio: pooledRatio(records),
    bestBand: tightestOf(records.map((record) => record.bestBand)),
    leanCents: leanOfRecords(records),
  }));
}

export function weakestInterval(
  progress: readonly IntervalProgress[],
): IntervalProgress | null {
  const rated = progress.filter(isRated);
  if (rated.length === 0) return null;
  return rated.reduce((weakest, item) =>
    item.inBandRatio < weakest.inBandRatio ? item : weakest,
  );
}

export function inBandSeries(
  history: IntonationHistory,
  count: number,
): number[] {
  return holdRecords(history)
    .sort((a, b) => b.startedAtMs - a.startedAtMs)
    .slice(0, count)
    .reverse()
    .map(inBandRatio)
    .filter((ratio): ratio is number => ratio !== null);
}

export function inBandRatioSince(
  history: IntonationHistory,
  nowMs: number,
  days: number = PROGRESS_WINDOW_DAYS,
): number | null {
  const since = nowMs - days * MS_PER_DAY;
  return pooledRatio(
    holdRecords(history).filter((record) => record.startedAtMs >= since),
  );
}

export function longestHoldSeconds(history: IntonationHistory): number {
  return holdRecords(history).reduce(
    (longest, record) => Math.max(longest, record.longestHoldSeconds),
    0,
  );
}

export function inBandSecondsByDay(
  history: IntonationHistory,
  dayOf: (epochMs: number) => string,
): DayInBand[] {
  const totals = new Map<string, number>();
  for (const record of holdRecords(history)) {
    const day = dayOf(record.startedAtMs);
    totals.set(day, (totals.get(day) ?? 0) + record.inBandSeconds);
  }
  return [...totals].map(([day, inBandSeconds]) => ({ day, inBandSeconds }));
}
