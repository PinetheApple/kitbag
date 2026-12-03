import type { A4Range } from '@kitbag/core-design';
import type { ToolHost } from '@kitbag/core-plugin-api';
import type { ComponentType } from 'react';

// Stand-ins for core-plugin-api exports (#825, #844, #854); DroneHost becomes ToolHost.
// CHROMATIC_NAMES and ChromaticName have no core-plugin-api equivalent yet.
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

export interface DroneSheetProps {
  readonly onClose: () => void;
}

export interface DroneActions {
  readonly play: () => void;
  readonly stop: () => void;
  readonly setRoot: (pitchClass: number) => void;
}

export interface ToolDrone {
  readonly Sheet: ComponentType<DroneSheetProps>;
  readonly actions: DroneActions;
  readonly useOn: () => boolean;
  readonly useRootMidi: () => number;
  readonly useSummary: () => string;
}

export const CHROMATIC_NAMES = [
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
export type ChromaticName = (typeof CHROMATIC_NAMES)[number];

export const SEMITONES_PER_OCTAVE = 12;

export function modulo(value: number, divisor: number): number {
  return ((value % divisor) + divisor) % divisor;
}
