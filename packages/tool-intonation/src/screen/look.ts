import {
  fontFamily,
  iconSizes,
  size,
  space,
  textRoles,
  type TypeRole,
} from '@kitbag/core-design';

export const strip = {
  grip: 28,
  gripRing: 2,
  bandEdge: 2,
  startMark: size.stroke,
  markInset: size.tunerCentreOverhang,
  targetLine: size.tunerCentreLine,
  tickHeight: 18,
  reachAbove: size.tunerNeedleOverhang + size.tunerNeedleCap,
} as const;

export const bandMix = { rest: 0.18, hit: 0.35 } as const;

export const statTile = {
  padV: space.rowGap,
  padH: space.sectionGap,
} as const;

export const statNumber: TypeRole = {
  family: fontFamily.display,
  weight: 700,
  size: 22,
  tabular: true,
};

export const tickText: TypeRole = textRoles.pegString;
export const centreTickText: TypeRole = { ...textRoles.pegString, weight: 500 };

export const HALF = 0.5;
export const READOUT_MAX_FONT_SCALE = 1.5;
export const READOUT_GLYPH = iconSizes.action;
export const MODE_OPTION_MIN_HEIGHT = 64;
