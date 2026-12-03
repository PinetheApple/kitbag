import { opacity, radius, size, space, textRoles } from './roles.ts';
import { fontFamily, type TypeRole } from './tokens.ts';

export const earTrainerPad = {
  columns: 4,
  cellHeight: 64,
  cellRadius: radius.row,
  gap: space.controlGap,
  resultRing: 2,
  markInset: space.chipGap,
  outOfPlay: opacity.muted,
} as const;

export const earTrainerKeys = {
  keyColumns: 6,
  degreeColumns: 7,
  keyHeight: 44,
  keyRadius: radius.row,
  gap: space.chipGap,
  border: size.stroke,
} as const;

export const earTrainerText = {
  padDegree: {
    family: fontFamily.display,
    weight: 700,
    size: 22,
    tabular: true,
  },
  padName: textRoles.sheetHint,
  key: textRoles.rowTitle,
  progress: textRoles.editValue,
  readoutValue: {
    family: fontFamily.display,
    weight: 700,
    size: 64,
    tracking: -0.03,
    tabular: true,
  },
  readoutCaption: {
    family: fontFamily.display,
    weight: 400,
    size: 13,
    tracking: 0.08,
    tabular: true,
  },
} as const satisfies Readonly<Record<string, TypeRole>>;
