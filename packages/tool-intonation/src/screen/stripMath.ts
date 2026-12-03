export const STRIP_FULL_SCALE_CENTS = 50;
export const NUDGE_CENTS = 1;

export interface CentsBounds {
  readonly min: number;
  readonly max: number;
}

function clamp(value: number, bounds: CentsBounds): number {
  'worklet';
  return Math.min(bounds.max, Math.max(bounds.min, value));
}

const GRIP_BOUNDS: CentsBounds = {
  min: -STRIP_FULL_SCALE_CENTS,
  max: STRIP_FULL_SCALE_CENTS,
};

export function clampGrip(cents: number): number {
  'worklet';
  return clamp(cents, GRIP_BOUNDS);
}

export function stripFraction(cents: number): number {
  'worklet';
  const spanCents = 2 * STRIP_FULL_SCALE_CENTS;
  return Math.min(1, Math.max(0, (cents + STRIP_FULL_SCALE_CENTS) / spanCents));
}

export function gripFromDrag(
  originCents: number,
  translationX: number,
  stripWidth: number,
): number {
  'worklet';
  if (stripWidth <= 0) return originCents;
  const spanCents = 2 * STRIP_FULL_SCALE_CENTS;
  return clampGrip(originCents + (translationX / stripWidth) * spanCents);
}

export function toneDetune(
  offsetCents: number,
  gripCents: number,
  bounds: CentsBounds,
): number {
  'worklet';
  return clamp(offsetCents + gripCents, bounds);
}

export function missOf(offsetCents: number, gripCents: number): number {
  return Math.round(offsetCents + gripCents);
}
