import { FACT_SEPARATOR } from '@kitbag/core-design';

import { noteName } from './pitch.ts';
import { voicingLabel, type DroneVoicing } from './voicings.ts';

const HZ_DECIMALS = 1;
const MINUS = '−';
const PLUS = '+';

export function readoutCaption(voicing: DroneVoicing, hz: number): string {
  const label = voicingLabel(voicing).toUpperCase();
  return `${label}${FACT_SEPARATOR}${hz.toFixed(HZ_DECIMALS)} HZ`;
}

export function homeSubtext(
  note: number,
  voicing: DroneVoicing,
  instrument: string,
): string {
  return [noteName(note), voicingLabel(voicing).toLowerCase(), instrument].join(
    FACT_SEPARATOR,
  );
}

export function fineTuneText(cents: number): string {
  if (cents === 0) return '0 ¢';
  const sign = cents > 0 ? PLUS : MINUS;
  return `${sign}${String(Math.abs(cents))} ¢`;
}
