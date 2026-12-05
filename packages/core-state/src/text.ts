import { SECONDS_PER_MINUTE } from '@kitbag/core-db/src/units';

export const MINUS = '−';
export { SECONDS_PER_MINUTE };

const SPEED_DECIMALS = 2;
const MINUTES_PER_HOUR = 60;
const TWO_DIGITS = 2;
const PAIR = 2;

export function listedNames(names: readonly string[]): string {
  if (names.length <= PAIR) return names.join(' and ');
  return `${names.slice(0, -1).join(', ')}, and ${names.at(-1) ?? ''}`;
}

export function roundedSpeed(rate: number): number {
  return Number(rate.toFixed(SPEED_DECIMALS));
}

export function speedText(rate: number): string {
  return String(roundedSpeed(rate));
}

export interface ClockParts {
  readonly hours: number;
  readonly minutes: number;
  readonly seconds: number;
}

export function clockParts(totalSeconds: number): ClockParts {
  'worklet';
  const whole = Math.max(0, Math.floor(totalSeconds));
  const totalMinutes = Math.floor(whole / SECONDS_PER_MINUTE);
  return {
    hours: Math.floor(totalMinutes / MINUTES_PER_HOUR),
    minutes: totalMinutes % MINUTES_PER_HOUR,
    seconds: whole % SECONDS_PER_MINUTE,
  };
}

export function pad(value: number): string {
  'worklet';
  return String(value).padStart(TWO_DIGITS, '0');
}

export function formatClockSeconds(totalSeconds: number): string {
  'worklet';
  const { hours, minutes, seconds } = clockParts(totalSeconds);
  if (hours === 0) return `${String(minutes)}:${pad(seconds)}`;
  return `${String(hours)}:${pad(minutes)}:${pad(seconds)}`;
}

export function clockTime(at: Date): string {
  return `${pad(at.getHours())}:${pad(at.getMinutes())}`;
}
