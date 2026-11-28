import type {
  ManualTempo,
  MeterOverride,
  TempoCorrection,
} from '@kitbag/core-db';

import type { MixerHold } from '../stemPlayer/mixerSession.ts';
import type { StemPlayerActions } from '../stemPlayer/store.ts';
import type { SongManualTempoActions } from './manualTempo.ts';
import type { SongClickActions } from './songClick.ts';

export interface SongSession {
  readonly hold: MixerHold;
  readonly loaded: Promise<void>;
}

export type SongPlayerActions = Pick<
  StemPlayerActions,
  | 'togglePlay'
  | 'playFromCard'
  | 'retryStart'
  | 'dismissStartFailed'
  | 'playFrom'
  | 'pauseIfSounding'
  | 'scrub'
  | 'cancelScrub'
  | 'seek'
  | 'skip'
  | 'markLoop'
  | 'moveLoopEdge'
  | 'toggleClick'
  | 'setSpeed'
  | 'onSongEnd'
  | 'songStillEnded'
  | 'stopAdvancing'
  | 'handToMetronome'
  | 'handOver'
  | 'takeOver'
  | 'pressNext'
  | 'pressNextPaused'
  | 'pressPrevious'
  | 'onPrevious'
  | 'playheadSeconds'
  | 'setTempoMode'
> &
  SongClickActions &
  SongManualTempoActions & {
    readonly open: (songId: number, waveformBars: number) => SongSession;
    readonly close: () => void;
    readonly onCardStop: (listener: () => void) => () => void;
    readonly meterOverrideChanged: (
      songId: number,
      override: MeterOverride,
    ) => void;
    readonly tempoCorrectionChanged: (
      songId: number,
      correction: TempoCorrection,
    ) => void;
    readonly tempoCorrectionSettled: (songId: number) => void;
    readonly playheadBeatSeconds: () => number | null;
    readonly previewTempo: (tempo: ManualTempo | null) => void;
    readonly dismissMeterNotice: () => void;
    readonly saveForSong: () => Promise<void>;
    readonly resetSpeed: () => Promise<void>;
  };
