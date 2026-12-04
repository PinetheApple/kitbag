import type { ToneConstants } from '@kitbag/core-plugin-api';

import { BAND_LADDER_CENTS } from './bands.ts';
import type {
  EarSessionRecord,
  HoldSessionRecord,
  IntonationHistory,
  IntonationMode,
  IntonationSessionRecord,
} from './history.ts';

export const HISTORY_KEY = 'history.v1';

export interface SavedHistory {
  readonly history: IntonationHistory;
}

export const NO_HISTORY: SavedHistory = { history: [] };

export type HistoryBounds = Pick<ToneConstants, 'intervalCount' | 'noteBounds'>;

type Fields = Readonly<Record<string, unknown>>;

const HOLD_AMOUNTS = [
  'sessionSeconds',
  'inBandSeconds',
  'pitchedSeconds',
  'longestHoldSeconds',
  'cleanHolds',
] as const satisfies readonly (keyof HoldSessionRecord)[];

const EAR_AMOUNTS = [
  'answered',
  'inBandCount',
  'score',
  'averageMissCents',
  'bestStreak',
] as const satisfies readonly (keyof EarSessionRecord)[];

const AMOUNTS: Readonly<Record<IntonationMode, readonly string[]>> = {
  singOrPlay: HOLD_AMOUNTS,
  tuneByEar: EAR_AMOUNTS,
};

function isFields(value: unknown): value is Fields {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function isAmount(value: unknown): boolean {
  return isFiniteNumber(value) && value >= 0;
}

function isIndexBelow(value: unknown, count: number): boolean {
  return Number.isInteger(value) && Number(value) >= 0 && Number(value) < count;
}

function isMode(value: unknown): value is IntonationMode {
  return typeof value === 'string' && Object.hasOwn(AMOUNTS, value);
}

function isTarget(value: unknown, bounds: HistoryBounds): boolean {
  if (!isFields(value)) return false;
  const { min, max } = bounds.noteBounds;
  const { rootMidi } = value;
  return (
    isIndexBelow(value.intervalIndex, bounds.intervalCount) &&
    Number.isInteger(rootMidi) &&
    Number(rootMidi) >= min &&
    Number(rootMidi) <= max
  );
}

function isRecord(
  value: unknown,
  bounds: HistoryBounds,
): value is IntonationSessionRecord {
  if (!isFields(value) || !isMode(value.mode)) return false;
  return (
    typeof value.id === 'string' &&
    isFiniteNumber(value.startedAtMs) &&
    isTarget(value.target, bounds) &&
    BAND_LADDER_CENTS.some((band) => band === value.bestBand) &&
    (value.leanCents === null || isFiniteNumber(value.leanCents)) &&
    AMOUNTS[value.mode].every((field) => isAmount(value[field]))
  );
}

export function validHistory(
  value: unknown,
  bounds: HistoryBounds,
): IntonationHistory {
  if (!Array.isArray(value)) return [];
  const readable = (item: unknown) => isRecord(item, bounds);
  return value.every(readable) ? value : value.filter(readable);
}
