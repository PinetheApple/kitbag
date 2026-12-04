import type { SongLibraryRepository } from '@kitbag/core-db';
import type {
  KB_MIXDOWN_STATE,
  KitbagCommandsSpec,
  LibraryConstants,
  MixdownStart,
  SongTransportRequest,
} from '@kitbag/core-native';

import type { SongLibraryActions } from '../songLibrary/store.ts';

export type StemPlayerCommands = Pick<
  KitbagCommandsSpec,
  | 'start'
  | 'engineHold'
  | 'engineRelease'
  | 'loadTrack'
  | 'mixerUnloadTrack'
  | 'mixerSetGain'
  | 'mixerSetMute'
  | 'mixerSetSolo'
  | 'mixerSetMasterGain'
  | 'mixerMasterGain'
  | 'mixerPlay'
  | 'mixerPause'
  | 'mixerStop'
  | 'mixerSeek'
  | 'songCountIn'
  | 'songPause'
  | 'songStop'
  | 'mixerSetLoop'
  | 'mixerClearLoop'
  | 'mixerSetRate'
  | 'mixerRate'
  | 'mixerSetTrackPitch'
  | 'mixerTrackPitch'
  | 'mixerTrackFrames'
  | 'setGrid'
  | 'clearGrid'
  | 'setGridGrouping'
  | 'setGridRate'
  | 'metronomeFollowMixer'
  | 'metronomeStart'
  | 'metronomeStop'
  | 'setSubdivision'
  | 'setSounds'
  | 'setBarMute'
  | 'setCountIn'
  | 'songTransportShow'
  | 'songTransportOrder'
  | 'songTransportHide'
> & {
  readonly onSongStopped: (handler: () => void) => {
    readonly remove: () => void;
  };
  readonly onSongTransport: (
    handler: (request: SongTransportRequest) => void,
  ) => {
    readonly remove: () => void;
  };
  readonly onSongEnded: (handler: () => void) => {
    readonly remove: () => void;
  };
};

// Synchronous HostObject reads, taken at human speed on the JS thread.
export interface StemPlayerEngine {
  readonly sampleRate: () => number;
  readonly position: () => number;
  readonly playing: () => boolean;
  readonly nowFrame: () => number;
}

export type StemPlayerRecords = Pick<
  SongLibraryRepository,
  | 'readStemSet'
  | 'saveStemMix'
  | 'renameStem'
  | 'saveLyricsRetimed'
  | 'saveStemSetMeterOverride'
  | 'saveStemSetClick'
  | 'saveStemSetChosenTempoMode'
  | 'saveStemSetSpeedKey'
  | 'saveStemSetManualTempo'
>;

// The metronome tool's transport, running or paused behind its notification;
// opening a mixer session or starting its click displaces it.
export interface SharedMetronome {
  readonly active: () => boolean;
  readonly release: () => void;
  readonly showStopped: () => void;
}

export interface MixerRuntime {
  readonly commands: StemPlayerCommands;
  readonly engine: StemPlayerEngine;
  readonly sharedMetronome: SharedMetronome;
  readonly readWaveform: (
    relativePath: string,
    buckets: number,
  ) => Promise<readonly number[]>;
}

export interface MixdownRuntime {
  readonly start: (fileName: string) => Promise<MixdownStart>;
  readonly cancel: () => void;
  readonly progress: () => number;
  readonly state: () => KB_MIXDOWN_STATE;
  readonly share: (path: string) => Promise<void>;
  readonly announce: (message: string) => void;
  readonly foreground: () => boolean;
  readonly codes: () => Pick<
    LibraryConstants,
    'exportNoShareTarget' | 'exportMaxBaseNameBytes'
  >;
}

export interface StemPlayerRuntime extends MixerRuntime {
  readonly records: StemPlayerRecords;
  readonly library: Pick<SongLibraryActions, 'refresh'>;
  readonly countInBars: () => number;
  readonly mixdown: MixdownRuntime;
}

let configured: StemPlayerRuntime | undefined;

export function configureStemPlayer(runtime: StemPlayerRuntime): void {
  if (configured !== undefined && configured !== runtime) {
    throw new Error('Stem player is already configured');
  }
  configured = runtime;
}

export function getStemPlayer(): StemPlayerRuntime {
  if (configured === undefined) {
    throw new Error('Stem player is not configured');
  }
  return configured;
}
