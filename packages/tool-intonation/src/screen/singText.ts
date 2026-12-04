import { wholeClock } from '@kitbag/core-design';
import type { ToneInterval } from '@kitbag/core-plugin-api';

import {
  TOP_BAND,
  type BandCents,
  type HoldSeconds,
  type HoldSummary,
  type SessionMinutes,
} from '../logic.ts';
import {
  bandLabel,
  intervalIndexOf,
  intervalName,
  percentOf,
  pureDetail,
  SEP,
  signedTenths,
  signOf,
} from './earText.ts';

export type PitchZone = 'silent' | 'inBand' | 'sharp' | 'flat';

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

export const NO_SOUND_CARD = {
  label: 'No sound',
  text: "Can't hear anything. Hold the phone closer to the instrument.",
} as const;

type HeardZone = Exclude<PitchZone, 'silent'>;

const ZONE_WORDS: Readonly<Record<HeardZone, string>> = {
  inBand: 'hold',
  sharp: 'tune down',
  flat: 'tune up',
};

const ZONE_NAMES: Readonly<Record<HeardZone, string>> = {
  inBand: 'in band',
  sharp: 'sharp',
  flat: 'flat',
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
  const words = zone === 'silent' ? '' : ZONE_WORDS[zone];
  return `${signOf(whole)}${String(Math.abs(whole))} cents${SEP}${words}`;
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
  'worklet';
  if (zone === 'silent') return `${NO_NOTE_TEXT}, ${playCaption(note)}`;
  return `${note}, ${ZONE_NAMES[zone]}, ${ZONE_WORDS[zone]}`;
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
  return `in band, of ${wholeClock(summary.sessionSeconds)}${share}`;
}

export function longestHoldText(seconds: number): string {
  return `${seconds.toFixed(TENTHS)} s`;
}

export const CLEAN_HOLDS_LABEL = `Clean holds at ${bandLabel(TOP_BAND)}`;

export function holdBestText(ratio: number): string {
  return `Your best for this target is ${percentOf(ratio)} in band.`;
}
