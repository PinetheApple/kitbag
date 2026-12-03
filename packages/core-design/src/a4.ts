export interface A4Range {
  readonly min: number;
  readonly max: number;
  readonly default: number;
}

export function stepA4(current: number, delta: number, range: A4Range): number {
  return Math.min(range.max, Math.max(range.min, Math.round(current + delta)));
}

export const A4_REFERENCE = 'A4 reference';

export function a4HzText(hz: number): string {
  return `${String(hz)} Hz`;
}

export function a4RowLabel(hz: number): string {
  return `${A4_REFERENCE}, ${String(hz)} hertz`;
}

export function a4RangeText(range: A4Range): string {
  return `${String(range.min)}–${a4HzText(range.max)}`;
}
