import { DONE_LABEL } from './actionLabels.ts';
const QUARTER_NOTE = 4;
export const SECONDS_PER_MINUTE = 60;
const MINUTES_PER_HOUR = 60;
const TENTHS = 10;
const TWO_DIGITS = 2;

export type MeterGridState = 'ready' | 'pending' | 'failed';

export const meterCopy = {
  title: 'Meter',
  beatsPerBar: 'Beats per bar',
  barOne: 'Bar 1',
  barOneHere: 'Bar 1 here',
  useDetected: 'Use detected',
  done: DONE_LABEL,
  overriddenBadge: 'YOURS',
  overriddenSuffix: 'yours',
  close: 'Close the meter sheet',
  pending: 'Available once the beat is found',
  barOneOverridden: 'Yours. Set with the playhead.',
  playhead: 'Playhead',
  playheadExplanation: 'Its nearest beat becomes bar 1',
  playheadExplanationSpoken: 'The beat nearest the playhead becomes bar 1',
} as const;

export interface MeterChoice {
  readonly meterBeatsPerBar: number | null;
  readonly barOneSeconds: number | null;
}

export function signatureLabel(beats: number, denominator: number): string {
  return `${String(beats)}/${String(denominator)}`;
}

export function meterLabel(beatsPerBar: number): string {
  return signatureLabel(beatsPerBar, QUARTER_NOTE);
}

function pad(value: number): string {
  'worklet';
  return String(value).padStart(TWO_DIGITS, '0');
}

function shownSeconds(seconds: number): number {
  'worklet';
  return Number.isFinite(seconds) ? Math.max(0, seconds) : 0;
}

function clockOf(whole: number): string {
  'worklet';
  const totalMinutes = Math.floor(whole / SECONDS_PER_MINUTE);
  const hours = Math.floor(totalMinutes / MINUTES_PER_HOUR);
  const rest = pad(whole % SECONDS_PER_MINUTE);
  return hours === 0
    ? `${String(totalMinutes)}:${rest}`
    : `${String(hours)}:${pad(totalMinutes % MINUTES_PER_HOUR)}:${rest}`;
}

export function wholeClock(seconds: number): string {
  'worklet';
  return clockOf(Math.floor(shownSeconds(seconds)));
}

export function tenthsClock(seconds: number): string {
  'worklet';
  const tenths = Math.round(shownSeconds(seconds) * TENTHS);
  return `${clockOf(Math.floor(tenths / TENTHS))}.${String(tenths % TENTHS)}`;
}

export function isOverridden(choice: MeterChoice): boolean {
  return choice.meterBeatsPerBar !== null || choice.barOneSeconds !== null;
}

export function meterRowValue(
  beatsPerBar: number,
  overridden: boolean,
): string {
  const meter = meterLabel(beatsPerBar);
  return overridden ? `${meter} · ${meterCopy.overriddenSuffix}` : meter;
}

export function detectedHint(
  detectedMeter: number,
  detectedBarOneSeconds: number,
  overridden: boolean,
): string {
  const meter = `Detected: ${meterLabel(detectedMeter)}`;
  return overridden
    ? `${meter}, bar 1 at ${tenthsClock(detectedBarOneSeconds)}`
    : meter;
}

export function barOneLabel(seconds: number): string {
  return `${meterCopy.barOne} at ${tenthsClock(seconds)}`;
}

export function playheadValue(seconds: number): string {
  'worklet';
  return `${meterCopy.playhead} ${tenthsClock(seconds)}`;
}
