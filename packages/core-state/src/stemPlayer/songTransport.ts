import type { SongTransportShowState } from '@kitbag/core-native';

import { START_ORIGIN, type StartOrigin } from '../startOutcome.ts';
import type { MixerRuntime } from './runtime.ts';
import type { StemPlayerState } from './store.ts';
import { secondsToFrames } from './time.ts';

export const SKIP_SECONDS = 10;

// Within this of the end, play starts the song over: the mixer stops on the
// last frame, so a press there would otherwise play nothing.
export const END_SLACK_SECONDS = 0.25;

export function restartFromFrame(
  durationFrames: number,
  engineRate: number,
): number {
  return durationFrames - secondsToFrames(END_SLACK_SECONDS, engineRate);
}

export type SongCardOwner = Pick<
  SongTransportShowState,
  'session' | 'followsPlayOrder'
>;

export function songTransportShown(
  state: Pick<
    StemPlayerState,
    'title' | 'artist' | 'durationFrames' | 'engineRate'
  >,
  card: SongCardOwner,
  countingIn = false,
): SongTransportShowState {
  return {
    ...card,
    playing: true,
    countingIn,
    title: state.title,
    artist: state.artist,
    durationFrames: state.durationFrames,
    restartFromFrame: restartFromFrame(state.durationFrames, state.engineRate),
    skipSeconds: SKIP_SECONDS,
  };
}

export function showStartRefused(
  set: (change: Pick<StemPlayerState, 'startFailedAt'>) => void,
  get: () => Pick<
    StemPlayerState,
    'title' | 'artist' | 'durationFrames' | 'engineRate'
  >,
  runtimeOf: () => Pick<MixerRuntime, 'commands'>,
  card: () => SongCardOwner,
  now: () => number,
): (origin: StartOrigin) => void {
  return (origin) => {
    if (origin === START_ORIGIN.app) set({ startFailedAt: now() });
    runtimeOf().commands.songTransportShow({
      ...songTransportShown(get(), card()),
      playing: false,
    });
  };
}
