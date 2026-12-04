import {
  getKitbagCommands,
  getKitbagHostObject,
  getKitbagLibrary,
  setTrackKey,
} from '@kitbag/core-native';
import type { MixerRuntime, StemPlayerCommands } from '@kitbag/core-state';

import { askForNotificationsOnce } from './notificationPermission.ts';
import { metronomeTransport } from './transportRuntime.ts';

// Resolved per call: the TurboModule throws in a build without it, and this
// file loads with the root layout.
const commands: StemPlayerCommands = {
  start: () => getKitbagCommands().start(),
  engineHold: () => getKitbagCommands().engineHold(),
  engineRelease: () => {
    getKitbagCommands().engineRelease();
  },
  loadTrack: (track, relativePath) =>
    getKitbagCommands().loadTrack(track, relativePath),
  mixerUnloadTrack: (track) => {
    getKitbagCommands().mixerUnloadTrack(track);
  },
  mixerSetGain: (track, gain) => {
    getKitbagCommands().mixerSetGain(track, gain);
  },
  mixerSetMute: (track, muted) => {
    getKitbagCommands().mixerSetMute(track, muted);
  },
  mixerSetSolo: (track, soloed) => {
    getKitbagCommands().mixerSetSolo(track, soloed);
  },
  mixerSetMasterGain: (gain) => {
    getKitbagCommands().mixerSetMasterGain(gain);
  },
  mixerMasterGain: () => getKitbagCommands().mixerMasterGain(),
  mixerPlay: () => getKitbagCommands().mixerPlay(),
  mixerPause: () => {
    getKitbagCommands().mixerPause();
  },
  mixerStop: () => {
    getKitbagCommands().mixerStop();
  },
  mixerSeek: (frame) => {
    getKitbagCommands().mixerSeek(frame);
  },
  songCountIn: (endFrame, beatFrames, beatsPerBar, startClick) =>
    getKitbagCommands().songCountIn(
      endFrame,
      beatFrames,
      beatsPerBar,
      startClick,
    ),
  songPause: () => {
    getKitbagCommands().songPause();
  },
  songStop: () => {
    getKitbagCommands().songStop();
  },
  mixerSetLoop: (start, end) => getKitbagCommands().mixerSetLoop(start, end),
  mixerClearLoop: () => getKitbagCommands().mixerClearLoop(),
  mixerSetRate: (rate) => getKitbagCommands().mixerSetRate(rate),
  mixerRate: () => getKitbagCommands().mixerRate(),
  mixerSetTrackPitch: (track, semitones) =>
    setTrackKey(getKitbagCommands(), track, semitones),
  mixerTrackPitch: (track) => getKitbagCommands().mixerTrackPitch(track),
  mixerTrackFrames: (track) => getKitbagCommands().mixerTrackFrames(track),
  setGrid: (beats, downbeats, anchor) =>
    getKitbagCommands().setGrid(beats, downbeats, anchor),
  clearGrid: () => {
    getKitbagCommands().clearGrid();
  },
  setGridGrouping: (sizes) => getKitbagCommands().setGridGrouping(sizes),
  setGridRate: (rate) => getKitbagCommands().setGridRate(rate),
  metronomeFollowMixer: (enabled) => {
    getKitbagCommands().metronomeFollowMixer(enabled);
  },
  metronomeStart: (anchor) => getKitbagCommands().metronomeStart(anchor),
  metronomeStop: () => {
    getKitbagCommands().metronomeStop();
  },
  setSubdivision: (subdivision) => {
    getKitbagCommands().setSubdivision(subdivision);
  },
  setSounds: (normal, accent) => {
    getKitbagCommands().setSounds(normal, accent);
  },
  setBarMute: (enabled, playBars, muteBars) => {
    getKitbagCommands().setBarMute(enabled, playBars, muteBars);
  },
  setCountIn: (bars, distinct, sound) => {
    getKitbagCommands().setCountIn(bars, distinct, sound);
  },
  songTransportShow: (state) => {
    askForNotificationsOnce();
    getKitbagCommands().songTransportShow(state);
  },
  songTransportOrder: (order) => {
    getKitbagCommands().songTransportOrder(order);
  },
  songTransportHide: () => {
    getKitbagCommands().songTransportHide();
  },
  onSongStopped: (handler) => getKitbagCommands().onSongStopped(handler),
  onSongTransport: (handler) => getKitbagCommands().onSongTransport(handler),
  onSongEnded: (handler) => getKitbagCommands().onSongEnded(handler),
};

export const mixerRuntime: MixerRuntime = {
  commands,
  sharedMetronome: {
    active: metronomeTransport.active,
    release: metronomeTransport.release,
    showStopped: metronomeTransport.showStopped,
  },
  engine: {
    sampleRate: () => getKitbagHostObject().engine_sample_rate,
    position: () => getKitbagHostObject().mixer_position,
    playing: () => getKitbagHostObject().mixer_playing !== 0,
    nowFrame: () => getKitbagHostObject().frames_rendered,
  },
  readWaveform: (path, buckets) =>
    getKitbagLibrary().readWaveform(path, buckets),
};
