import { a4HzText, type A4Range } from '@kitbag/core-design';

export type { A4Range };

export function effectiveA4(a4Hz: number | null, range: A4Range): number {
  return a4Hz ?? range.default;
}

export function a4Label(hz: number): string {
  return `A4 · ${a4HzText(hz)}`;
}
