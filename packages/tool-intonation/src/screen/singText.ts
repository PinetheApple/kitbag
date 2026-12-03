import type { ToneInterval } from '@kitbag/core-plugin-api';

import {
  BAND_LADDER_CENTS,
  type BandCents,
  type HoldSeconds,
  type HoldSummary,
  type SessionMinutes,
} from '../logic.ts';
import {
  bandLabel,
  intervalIndexOf,
  intervalName,
  MINUS,
  percentOf,
  pureDetail,
  SEP,
  signedTenths,
} from './earText.ts';

export type PitchZone = 'silent' | 'inBand' | 'sharp' | 'flat';

const SECONDS_PER_MINUTE = 60;
const CLOCK_PAD = 2;
const TENTHS = 1;
const PURE_HINT_INTERVALS = [
  intervalIndexOf('Maj 3rd'),
  intervalIndexOf('5th'),
  intervalIndexOf('Min 3rd'),
] as const;

export const NO_NOTE_TEXT = 'No note';
export const HOLD_LABEL = 'Hold';
export const HOLD_RESET_LABEL = `Hold${SEP}starts again in band`;
export const HOLD_START_HINT = 'Starts the drone, then listens.';
export const MIC_DENIED_HINT =
  'You can still play the drone from the row above.';
export const MIC_FAILED_CAPTION = 'Couldn’t start the microphone.';

export const MIC_CARD = {
  title: 'Microphone needed',
  body: 'The trainer needs the microphone to hear you. It listens only while this screen is open. Tune by ear needs no microphone.',
  allow: 'Allow microphone',
} as const;

export const SPEAKER_CARD = {
  title: 'Headphones work best',
  body: 'The phone speaker plays the drone into the mic, so the reading can follow the drone instead of you. Training still runs.',
  dismiss: 'Got it',
} as const;

const ZONE_WORDS: Readonly<Record<Exclude<PitchZone, 'silent'>, string>> = {
  inBand: 'hold',
  sharp: 'tune down',
  flat: 'tune up',
};

export function zoneOf(
  centsFromPure: number | null,
  inBand: boolean,
): PitchZone {
  'worklet';
  if (centsFromPure === null) return 'silent';
  if (inBand) return 'inBand';
  return centsFromPure > 0 ? 'sharp' : 'flat';
}

export function liveCaption(centsFromPure: number, zone: PitchZone): string {
  'worklet';
  const whole = Math.round(centsFromPure);
  const sign = whole > 0 ? '+' : whole < 0 ? MINUS : '';
  const words = zone === 'silent' ? '' : ZONE_WORDS[zone];
  return `${sign}${String(Math.abs(whole))} cents${SEP}${words}`;
}

export function holdProgressText(
  progressSeconds: number,
  holdSeconds: HoldSeconds,
): string {
  'worklet';
  return `${progressSeconds.toFixed(TENTHS)} of ${String(holdSeconds)} s`;
}

export function playCaption(note: string): string {
  'worklet';
  return `Play ${note}`;
}

export function zoneLabel(note: string, zone: PitchZone): string {
  if (zone === 'silent') return `${NO_NOTE_TEXT}, ${playCaption(note)}`;
  return `${note}, ${zone === 'inBand' ? 'in band' : zone}, ${ZONE_WORDS[zone]}`;
}

export function holdDetail(
  centsFromEqual: number,
  holdSeconds: HoldSeconds,
): string {
  return `${pureDetail(centsFromEqual)}${SEP}hold ${String(holdSeconds)} s`;
}

export function secondsLabel(seconds: number): string {
  return `${String(seconds)} s`;
}

export function sessionLabel(limit: SessionMinutes): string {
  return limit === 'open' ? 'Open' : `${String(limit)} min`;
}

export function clockText(seconds: number): string {
  const whole = Math.floor(seconds);
  const minutes = Math.floor(whole / SECONDS_PER_MINUTE);
  const rest = String(whole % SECONDS_PER_MINUTE).padStart(CLOCK_PAD, '0');
  return `${String(minutes)}:${rest}`;
}

export function levelUpTitle(band: BandCents): string {
  return `Band now ${bandLabel(band)}`;
}

export function levelUpBody(from: BandCents, holdSeconds: HoldSeconds): string {
  return `You held ${bandLabel(from)} for ${String(holdSeconds)} s. Same target, tighter band.`;
}

export function pureHint(intervals: readonly ToneInterval[]): string {
  const listed = PURE_HINT_INTERVALS.map(
    (index) =>
      `${intervalName(index)} ${signedTenths(intervals[index]?.centsFromEqual ?? 0)}`,
  );
  return `Pure over the root: ${listed.join(', ')} from equal.`;
}

export function inBandDetail(summary: HoldSummary): string {
  const share =
    summary.inBandRatio === null
      ? ''
      : `${SEP}${percentOf(summary.inBandRatio)}`;
  return `in band, of ${clockText(summary.sessionSeconds)}${share}`;
}

export function longestHoldText(seconds: number): string {
  return `${seconds.toFixed(TENTHS)} s`;
}

export const CLEAN_HOLDS_LABEL = `Clean holds at ${bandLabel(Math.min(...BAND_LADDER_CENTS))}`;

export function holdBestText(ratio: number): string {
  return `Your best for this target is ${percentOf(ratio)} in band.`;
}
