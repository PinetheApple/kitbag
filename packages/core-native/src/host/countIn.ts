export function countPending(
  countEndFrame: number | null,
  nowFrame: number,
): boolean {
  'worklet';
  return countEndFrame !== null && nowFrame < countEndFrame;
}

export function playingOrCounting(
  mixerPlaying: number,
  nowFrame: number,
  countEndFrame: number | null,
): boolean {
  'worklet';
  return mixerPlaying !== 0 || countPending(countEndFrame, nowFrame);
}
