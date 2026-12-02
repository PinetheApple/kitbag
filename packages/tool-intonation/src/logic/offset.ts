import type { BandCents } from './bands.ts';

export const OFFSET_MARGIN_CENTS = 5;
export const MAX_OFFSET_CENTS = 40;
const SHARP_CHANCE = 0.5;

export type Rng = () => number;

export function detuneOffset(band: BandCents, rng: Rng): number {
  const least = band + OFFSET_MARGIN_CENTS;
  const magnitude = least + rng() * (MAX_OFFSET_CENTS - least);
  return rng() < SHARP_CHANCE ? magnitude : -magnitude;
}
