export type PureOffsetLookup = (intervalIndex: number) => number;

export function centsFromPure(
  centsFromEqualTarget: number,
  intervalIndex: number,
  pureOffset: PureOffsetLookup,
): number {
  'worklet';
  return centsFromEqualTarget - pureOffset(intervalIndex);
}
