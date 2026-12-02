export interface A4Range {
  readonly min: number;
  readonly max: number;
  readonly default: number;
}

export function stepA4(current: number, delta: number, range: A4Range): number {
  return Math.min(range.max, Math.max(range.min, Math.round(current + delta)));
}

export function a4RangeText(range: A4Range): string {
  return `${String(range.min)}–${String(range.max)} Hz`;
}
