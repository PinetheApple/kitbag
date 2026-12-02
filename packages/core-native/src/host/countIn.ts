import type { KitbagHostObject } from './KitbagHostObject.ts';

export function countPending(
  countEndFrame: number | null,
  nowFrame: number,
): boolean {
  'worklet';
  return countEndFrame !== null && nowFrame < countEndFrame;
}

export function playingOrCounting(
  mixerPlaying: number,
  countEndFrame: number | null,
  nowFrame: number,
): boolean {
  'worklet';
  return mixerPlaying !== 0 || countPending(countEndFrame, nowFrame);
}

export function hostStarted(
  host: Pick<KitbagHostObject, 'mixer_playing' | 'frames_rendered'>,
  countEndFrame: number | null,
): boolean {
  'worklet';
  return playingOrCounting(
    host.mixer_playing,
    countEndFrame,
    host.frames_rendered,
  );
}
