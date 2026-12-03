import type { ToneField } from '@kitbag/core-plugin-api';

import {
  KB_TONE_DETUNE_CENTS_BOUNDS,
  type KB_TONE_VOICE,
} from '../generated/nativeConstants.gen.ts';
import { installedHostOrUndefined } from './KitbagHostObject.ts';

/** Must equal kToneProps in cpp/KitbagHostObject.cpp. */
export const TONE_FIELD = {
  sounding: 'tone_sounding_',
  note: 'tone_note_',
  interval: 'tone_interval_',
  voicing: 'tone_voicing_',
  timbre: 'tone_timbre_',
  level: 'tone_level_',
} as const satisfies Record<ToneField, string>;

/** Must equal kToneDetuneCents in cpp/KitbagHostObject.cpp. */
export const TONE_DETUNE_CENTS_PREFIX = 'tone_detune_cents_';

/** kb_tone_is_sounding and kb_tone_get_*. */
export type ToneReadHost = Readonly<
  Record<`${(typeof TONE_FIELD)[ToneField]}${string}`, number>
>;
/** kb_tone_set_detune_cents. */
export type ToneDetuneHost = Record<
  `${typeof TONE_DETUNE_CENTS_PREFIX}${string}`,
  number
>;

const NOT_SOUNDING = 0;

/** The voice's kb_tone_is_sounding or kb_tone_get_* value; undefined before the HostObject is installed. */
export function readToneField(
  field: ToneField,
  voice: KB_TONE_VOICE,
): number | undefined {
  'worklet';
  return installedHostOrUndefined()?.[
    `${TONE_FIELD[field]}${String(voice)}` as const
  ];
}

export function readToneSounding(voice: KB_TONE_VOICE): boolean {
  'worklet';
  return (readToneField('sounding', voice) ?? NOT_SOUNDING) !== NOT_SOUNDING;
}

/** Glides the voice to `cents`, clamped to KB_TONE_DETUNE_CENTS_BOUNDS. */
export function writeToneDetune(voice: KB_TONE_VOICE, cents: number): void {
  'worklet';
  const host = installedHostOrUndefined();
  if (host === undefined) return;
  host[`${TONE_DETUNE_CENTS_PREFIX}${String(voice)}` as const] = Math.min(
    KB_TONE_DETUNE_CENTS_BOUNDS.max,
    Math.max(KB_TONE_DETUNE_CENTS_BOUNDS.min, cents),
  );
}
