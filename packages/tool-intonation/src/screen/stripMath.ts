export const STRIP_FULL_SCALE_CENTS = 50;
export const NUDGE_CENTS = 1;
const STRIP_SPAN_CENTS = 2 * STRIP_FULL_SCALE_CENTS;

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
const UNIT: CentsBounds = { min: 0, max: 1 };

export function clampGrip(cents: number): number {
  'worklet';
  return clamp(cents, GRIP_BOUNDS);
}

export function stripFraction(cents: number): number {
  'worklet';
  return clamp((cents + STRIP_FULL_SCALE_CENTS) / STRIP_SPAN_CENTS, UNIT);
}

export function gripFromDrag(
  originCents: number,
  translationX: number,
  stripWidth: number,
): number {
  'worklet';
  if (stripWidth <= 0) return originCents;
  return clampGrip(
    originCents + (translationX / stripWidth) * STRIP_SPAN_CENTS,
  );
}

export function toneDetune(
  offsetCents: number,
  gripCents: number,
  bounds: CentsBounds,
): number {
  'worklet';
  return clamp(offsetCents + gripCents, bounds);
}

export type TickAlign = 'start' | 'centre' | 'end';

const ALIGN_SHARE: Readonly<Record<TickAlign, number>> = {
  start: 0,
  centre: 0.5,
  end: 1,
};

export function tickLabelLeft(
  tickX: number,
  labelWidth: number,
  rowWidth: number,
  align: TickAlign,
  overhang: number,
): number {
  const reach = align === 'centre' ? overhang : 0;
  const left = tickX - labelWidth * ALIGN_SHARE[align];
  return Math.max(-reach, Math.min(rowWidth + reach - labelWidth, left));
}

export function missOf(offsetCents: number, gripCents: number): number {
  return Math.round(offsetCents + gripCents);
}
