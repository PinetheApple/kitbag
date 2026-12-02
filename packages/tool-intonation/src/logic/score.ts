import { isInBand, type BandCents } from './bands.ts';

export const CENTRE_SCORE = 100;

export function closenessScore(missCents: number, band: BandCents): number {
  if (!isInBand(missCents, band)) return 0;
  return Math.round(CENTRE_SCORE * (1 - Math.abs(missCents) / band));
}
