import { KB_MIXER_UNITY_RATE, KB_RESULT } from '@kitbag/core-native';
import {
  UNITY_GAIN,
  UNSHIFTED_KEY,
  type MixerRuntime,
} from '@kitbag/core-state';

const noEngine = () => Promise.resolve<number>(KB_RESULT.KB_ERROR_INTERNAL);
const ignore = () => undefined;
const nothingToStart = () => Promise.resolve<number>(KB_RESULT.KB_OK);
const NO_FRAMES = 0;

export const mixerRuntime: MixerRuntime = {
  commands: {
    start: noEngine,
    engineHold: noEngine,
    engineRelease: ignore,
    loadTrack: noEngine,
    mixerUnloadTrack: ignore,
    mixerSetGain: ignore,
    mixerSetMute: ignore,
    mixerSetSolo: ignore,
    mixerSetMasterGain: ignore,
    mixerMasterGain: () => Promise.resolve(UNITY_GAIN),
    mixerPlay: nothingToStart,
    mixerPause: ignore,
    mixerStop: ignore,
    mixerSeek: ignore,
    songCountIn: noEngine,
    songPause: ignore,
    songStop: ignore,
    mixerSetLoop: noEngine,
    mixerClearLoop: noEngine,
    mixerSetRate: noEngine,
    mixerRate: () => Promise.resolve(KB_MIXER_UNITY_RATE),
    mixerSetTrackPitch: noEngine,
    mixerTrackPitch: () => Promise.resolve(UNSHIFTED_KEY),
    mixerTrackFrames: () => Promise.resolve(NO_FRAMES),
    setGrid: noEngine,
    clearGrid: ignore,
    setGridGrouping: noEngine,
    setGridRate: noEngine,
    metronomeFollowMixer: ignore,
    metronomeStart: nothingToStart,
    metronomeStop: ignore,
    setSubdivision: ignore,
    setSounds: ignore,
    setBarMute: ignore,
    setCountIn: ignore,
    songTransportShow: ignore,
    songTransportOrder: ignore,
    songTransportHide: ignore,
    onSongStopped: () => ({ remove: ignore }),
    onSongTransport: () => ({ remove: ignore }),
    onSongEnded: () => ({ remove: ignore }),
  },
  sharedMetronome: {
    active: () => false,
    release: ignore,
    showStopped: ignore,
  },
  engine: {
    sampleRate: () => 0,
    position: () => 0,
    playing: () => false,
    nowFrame: () => 0,
  },
  readWaveform: () => Promise.reject(new Error('No waveforms on web')),
};
