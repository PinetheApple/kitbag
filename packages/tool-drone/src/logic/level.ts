import type { Bounds } from '@kitbag/core-plugin-api';

const PERCENT = 100;

export const LEVEL_ACCESSIBILITY_STEP = 1 / PERCENT;

export function fractionOfLevel(level: number, bounds: Bounds): number {
  return (level - bounds.min) / (bounds.max - bounds.min);
}

export function levelOfFraction(fraction: number, bounds: Bounds): number {
  return bounds.min + fraction * (bounds.max - bounds.min);
}

export function levelPercent(level: number, bounds: Bounds): string {
  return `${String(Math.round(fractionOfLevel(level, bounds) * PERCENT))}%`;
}
