import type { KB_TONE_VOICE } from '../generated/nativeConstants.gen.ts';
import { KITBAG_HOST_OBJECT_KEY, type HostGlobal } from './KitbagHostObject.ts';

/** Must equal kToneSounding in cpp/KitbagHostObject.cpp. */
export const TONE_SOUNDING_PREFIX = 'tone_sounding_';
/** Must equal kToneDetuneCents in cpp/KitbagHostObject.cpp. */
export const TONE_DETUNE_CENTS_PREFIX = 'tone_detune_cents_';

/** kb_tone_is_sounding per voice: 1 while audible, release included. */
export type ToneSoundingHost = Readonly<
  Record<`${typeof TONE_SOUNDING_PREFIX}${string}`, number>
>;
/** kb_tone_set_detune_cents per voice; write-only, lock-free. */
export type ToneDetuneHost = Record<
  `${typeof TONE_DETUNE_CENTS_PREFIX}${string}`,
  number
>;

const NOT_SOUNDING = 0;

function installedTone(): HostGlobal[typeof KITBAG_HOST_OBJECT_KEY] {
  'worklet';
  return (globalThis as HostGlobal)[KITBAG_HOST_OBJECT_KEY];
}

export function readToneSounding(voice: KB_TONE_VOICE): boolean {
  'worklet';
  const host = installedTone();
  const sounding =
    host?.[`${TONE_SOUNDING_PREFIX}${String(voice)}` as const] ?? NOT_SOUNDING;
  return sounding !== NOT_SOUNDING;
}

/** Glides the voice to `cents` of detune; nothing before the HostObject is installed. */
export function writeToneDetune(voice: KB_TONE_VOICE, cents: number): void {
  'worklet';
  const host = installedTone();
  if (host !== undefined)
    host[`${TONE_DETUNE_CENTS_PREFIX}${String(voice)}` as const] = cents;
}
