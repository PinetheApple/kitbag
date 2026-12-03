const DISPLAY_STEP_CENTS = 1;
const PURE_LEAN_LIMIT_CENTS = DISPLAY_STEP_CENTS / 2;

export type LeanDirection = 'flat' | 'sharp' | 'pure';

export interface Lean {
  readonly direction: LeanDirection;
  readonly cents: number;
}

export function leanOf(signedMeanCents: number): Lean {
  const cents = Math.abs(signedMeanCents);
  if (cents < PURE_LEAN_LIMIT_CENTS) return { direction: 'pure', cents };
  return { direction: signedMeanCents > 0 ? 'sharp' : 'flat', cents };
}

export function ratioOrNull(part: number, whole: number): number | null {
  return whole > 0 ? part / whole : null;
}

export function leanOfMean(signedSum: number, weight: number): Lean | null {
  const mean = ratioOrNull(signedSum, weight);
  return mean === null ? null : leanOf(mean);
}
