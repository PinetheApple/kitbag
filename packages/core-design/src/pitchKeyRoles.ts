import { fontFamily, type TypeRole } from './tokens.ts';

export const pitchKey = {
  height: 44,
  radius: 12,
  gap: 6,
  columns: 6,
} as const;

export const pitchKeyText = {
  family: fontFamily.display,
  weight: 500,
  size: 14.5,
} as const satisfies TypeRole;
