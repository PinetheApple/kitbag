import { size, space, textRoles } from './roles.ts';
import { fontFamily, type TypeRole } from './tokens.ts';

export const intonationStrip = {
  grip: 28,
  gripRing: 2,
  bandEdge: 2,
  startMark: size.stroke,
  markInset: size.tunerCentreOverhang,
  targetLine: size.tunerCentreLine,
  tickHeight: 18,
  tickInset: 2,
  reachAbove: size.tunerNeedleOverhang + size.tunerNeedleCap,
} as const;

export const intonationMix = { bandRest: 0.18, bandHit: 0.35 } as const;

export const intonationHold = { barHeight: 4, levelUpCardMs: 4000 } as const;

export const intonationStatTile = {
  padV: space.rowGap,
  padH: space.sectionGap,
} as const;

export const intonation = {
  readoutMaxFontScale: 1.5,
  modeOptionMinHeight: 64,
} as const;

export const intonationText = {
  statNumber: {
    family: fontFamily.display,
    weight: 700,
    size: 22,
    tabular: true,
  },
  tick: textRoles.pegString,
  centreTick: { ...textRoles.pegString, weight: 500 },
} as const satisfies Readonly<Record<string, TypeRole>>;
