import type { RetimeTap } from './lyrics.ts';

export interface StemRow {
  readonly id: number;
  readonly name: string;
  readonly role: string;
  readonly transposable: boolean;
  readonly key: number;
  readonly volume: number;
  readonly muted: boolean;
  readonly soloed: boolean;
  readonly loaded: boolean;
  readonly envelope: readonly number[] | null;
  readonly extent: number;
}

export type LoopState =
  | { readonly kind: 'off' }
  | { readonly kind: 'armed'; readonly startSec: number }
  | {
      readonly kind: 'on';
      readonly startSec: number;
      readonly endSec: number;
    };

export type RetimeState =
  | { readonly kind: 'off' }
  | {
      readonly kind: 'recording';
      readonly taps: readonly RetimeTap[];
      readonly nextLine: number;
      readonly shiftSteps: number;
      readonly playbackRate: number | null;
    };

export type StemPlayerStatus =
  'idle' | 'loading' | 'ready' | 'missing' | 'failed';

export type LoopFailure = 'tooShort' | 'pastEnd' | 'engine';

export type RetimeFailure = 'notStored';
