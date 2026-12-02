import type { ToolHost } from '@kitbag/core-plugin-api';

// Stand-ins for host API 1.3 (#825): swap each for its core-plugin-api export.
export type ToneVoice = number;
export type ToneField =
  'sounding' | 'note' | 'interval' | 'voicing' | 'timbre' | 'level';
export type ToneCommand = (voice: ToneVoice) => Promise<number>;
export type ToneSetter = (voice: ToneVoice, value: number) => Promise<number>;

export interface Bounds {
  readonly min: number;
  readonly max: number;
}

export interface ToneTimbre {
  readonly id: number;
  readonly name: string;
}

export interface ToneConstants {
  readonly voices: { readonly drone: ToneVoice; readonly note: ToneVoice };
  readonly voicings: {
    readonly root: number;
    readonly rootFifth: number;
    readonly major: number;
    readonly minor: number;
    readonly diminished: number;
  };
  readonly timbres: readonly ToneTimbre[];
  readonly noteBounds: Bounds;
  readonly levelBounds: Bounds;
  readonly fineCentsBounds: Bounds;
  readonly detuneCentsBounds: Bounds;
  readonly intervalCount: number;
  readonly defaultNote: number;
  readonly defaultLevel: number;
  readonly maxNoteMs: number;
  readonly noSetting: number;
  readonly ok: number;
}

export interface ToneReads {
  readonly sounding: (voice: ToneVoice) => boolean;
  readonly field: (field: ToneField, voice: ToneVoice) => number;
}

export interface ToolTone {
  readonly start: ToneCommand;
  readonly play: ToneSetter;
  readonly stop: ToneCommand;
  readonly setNote: ToneSetter;
  readonly setInterval: ToneSetter;
  readonly setVoicing: ToneSetter;
  readonly setTimbre: ToneSetter;
  readonly setFineCents: ToneSetter;
  readonly setLevel: ToneSetter;
  readonly reads: ToneReads;
  readonly writeDetune: (voice: ToneVoice, cents: number) => void;
  readonly constants: ToneConstants;
}

export interface A4Range extends Bounds {
  readonly default: number;
}

export interface ToolA4 {
  readonly useHz: () => number;
  readonly getHz: () => number;
  readonly setHz: (hz: number) => void;
  readonly range: A4Range;
}

export type DroneHost = Pick<ToolHost, 'store'> & {
  readonly tone: ToolTone;
  readonly a4: ToolA4;
};

export const KEY_TONICS = [
  'C',
  'C♯',
  'D',
  'E♭',
  'E',
  'F',
  'F♯',
  'G',
  'A♭',
  'A',
  'B♭',
  'B',
] as const;
export type KeyTonic = (typeof KEY_TONICS)[number];

export const SEMITONES_PER_OCTAVE = 12;

export function modulo(value: number, divisor: number): number {
  return ((value % divisor) + divisor) % divisor;
}
