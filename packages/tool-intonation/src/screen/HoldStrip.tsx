import {
  asPercent,
  createThemedStyles,
  intonationMix,
  intonationStrip as strip,
  mixHex,
  radius,
  size,
  TRANSPARENT,
  useTheme,
} from '@kitbag/core-design';
import { useCallback, useMemo } from 'react';
import { View, type LayoutChangeEvent } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
} from 'react-native-reanimated';

import type { BandCents } from '../logic.ts';
import { DashedMark } from './DragStrip.tsx';
import { stripFraction } from './stripMath.ts';
import { StripTicks } from './StripTicks.tsx';
import type { HoldLive } from './holdLive.ts';

const HALF = 0.5;

const useStyles = createThemedStyles((theme) => ({
  frame: {
    paddingTop: strip.reachAbove,
    paddingBottom: size.tunerNeedleOverhang,
  },
  strip: {
    height: size.tunerStrip,
    borderRadius: radius.tunerStrip,
    borderWidth: size.stroke,
    borderColor: theme.color.line,
    backgroundColor: theme.color.surface2,
  },
  band: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    borderLeftWidth: strip.bandEdge,
    borderRightWidth: strip.bandEdge,
    borderColor: theme.color.green,
  },
  edge: {
    position: 'absolute',
    top: strip.markInset,
    bottom: strip.markInset,
    width: strip.targetLine,
    marginLeft: -strip.targetLine * HALF,
  },
  centre: {
    position: 'absolute',
    left: asPercent(stripFraction(0)),
    top: -size.tunerCentreOverhang,
    bottom: -size.tunerCentreOverhang,
    width: size.tunerCentreLine,
    marginLeft: -size.tunerCentreLine * HALF,
    backgroundColor: theme.color.text,
  },
  needle: {
    position: 'absolute',
    left: 0,
    top: -size.tunerNeedleOverhang,
    bottom: -size.tunerNeedleOverhang,
    width: size.tunerNeedle,
    borderRadius: radius.tunerNeedle,
    backgroundColor: theme.color.text,
  },
  cap: {
    position: 'absolute',
    top: -size.tunerNeedleCap,
    left: size.tunerNeedle * HALF - size.tunerNeedleCap,
    borderLeftWidth: size.tunerNeedleCap,
    borderRightWidth: size.tunerNeedleCap,
    borderTopWidth: size.tunerNeedleCap,
    borderLeftColor: TRANSPARENT,
    borderRightColor: TRANSPARENT,
    borderTopColor: theme.color.text,
  },
}));

function spanOf(band: BandCents) {
  return {
    left: asPercent(stripFraction(-band)),
    right: asPercent(1 - stripFraction(band)),
  };
}

function OldEdges({ band }: { readonly band: BandCents }) {
  const styles = useStyles();
  return (
    <>
      {[-band, band].map((cents) => (
        <View
          key={cents}
          style={[styles.edge, { left: asPercent(stripFraction(cents)) }]}
        >
          <DashedMark variant="start" />
        </View>
      ))}
    </>
  );
}

export interface HoldStripProps {
  readonly band: BandCents;
  readonly previousBand: BandCents | null;
  readonly live: HoldLive;
}

export function HoldStrip({ band, previousBand, live }: HoldStripProps) {
  const styles = useStyles();
  const theme = useTheme();
  const width = useSharedValue(0);
  const { needle, heard, inBand } = live;
  const fills = useMemo(
    () => ({
      rest: mixHex(
        theme.color.green,
        theme.color.surface2,
        intonationMix.bandRest,
      ),
      hit: mixHex(
        theme.color.green,
        theme.color.surface2,
        intonationMix.bandHit,
      ),
    }),
    [theme],
  );
  const onLayout = useCallback(
    (event: LayoutChangeEvent) => {
      width.value = event.nativeEvent.layout.width;
    },
    [width],
  );
  const bandFill = useAnimatedStyle(() => ({
    backgroundColor: inBand.value > 0 ? fills.hit : fills.rest,
  }));
  const needleStyle = useAnimatedStyle(() => ({
    opacity: heard.value,
    transform: [
      {
        translateX:
          stripFraction(needle.value) * width.value - size.tunerNeedle * HALF,
      },
    ],
  }));
  const span = useMemo(() => spanOf(band), [band]);
  return (
    <View
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
    >
      <View style={styles.frame}>
        <View style={styles.strip} onLayout={onLayout}>
          <Animated.View style={[styles.band, span, bandFill]} />
          {previousBand === null ? null : <OldEdges band={previousBand} />}
          <View style={styles.centre} />
          <Animated.View style={[styles.needle, needleStyle]}>
            <View style={styles.cap} />
          </Animated.View>
        </View>
      </View>
      <StripTicks result={null} band={band} />
    </View>
  );
}
