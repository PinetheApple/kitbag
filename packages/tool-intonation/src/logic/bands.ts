const WIDE_BAND_CENTS = 15;
const MIDDLE_BAND_CENTS = 10;
const NARROW_BAND_CENTS = 5;

export const BAND_LADDER_CENTS = [
  WIDE_BAND_CENTS,
  MIDDLE_BAND_CENTS,
  NARROW_BAND_CENTS,
] as const;

export type BandCents = (typeof BAND_LADDER_CENTS)[number];

export const DEFAULT_START_BAND: BandCents = WIDE_BAND_CENTS;
export const TOP_BAND: BandCents = NARROW_BAND_CENTS;

export function nextBand(band: BandCents): BandCents {
  'worklet';
  return BAND_LADDER_CENTS[BAND_LADDER_CENTS.indexOf(band) + 1] ?? band;
}

export function isTopBand(band: BandCents): boolean {
  'worklet';
  return band === TOP_BAND;
}

export function isInBand(centsFromPure: number, band: BandCents): boolean {
  'worklet';
  return Math.abs(centsFromPure) <= band;
}

export function tighterOf(a: BandCents, b: BandCents): BandCents {
  'worklet';
  return Math.min(a, b) as BandCents;
}
