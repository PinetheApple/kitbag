export type PureOffsetLookup = (intervalIndex: number) => number;

export function centsFromPure(
  centsFromEqualTarget: number,
  intervalIndex: number,
  pureOffset: PureOffsetLookup,
): number {
  return centsFromEqualTarget - pureOffset(intervalIndex);
}
