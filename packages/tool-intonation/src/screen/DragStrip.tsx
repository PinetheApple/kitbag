import {
  asPercent,
  createThemedStyles,
  intonationMix,
  intonationStrip as strip,
  intonationText,
  mix,
  mixHex,
  radius,
  size,
  textStyle,
  useTheme,
  withAlpha,
} from '@kitbag/core-design';
import { useCallback, useMemo } from 'react';
import {
  Text,
  View,
  type AccessibilityActionEvent,
  type LayoutChangeEvent,
} from 'react-native';
import {
  GestureDetector,
  type usePanGesture,
} from 'react-native-gesture-handler';
import Animated, {
  useAnimatedStyle,
  type SharedValue,
} from 'react-native-reanimated';
import Svg, { Line } from 'react-native-svg';

import type { BandCents } from '../logic.ts';
import { bandEdgeLabel, CENTRE_LABEL, STRIP_END_LABELS } from './earText.ts';
import { NUDGE_CENTS, stripFraction } from './stripMath.ts';

export interface StripResult {
  readonly centreCents: number;
  readonly band: BandCents;
  readonly inBand: boolean;
}

export interface DragStripProps {
  readonly grip: SharedValue<number>;
  readonly dragging: SharedValue<number>;
  readonly stripWidth: SharedValue<number>;
  readonly drag: ReturnType<typeof usePanGesture>;
  readonly listening: boolean;
  readonly result: StripResult | null;
  readonly onNudge: (cents: number) => void;
  readonly onCheck: () => void;
}

const STRIP_LABEL = 'Tone';
const STRIP_HINT = 'Adjust in 1 cent steps; activate to check';
const ACTIONS = [
  { name: 'increment', label: 'Sharper' },
  { name: 'decrement', label: 'Flatter' },
  { name: 'activate', label: 'Check' },
];
const HALF = 0.5;
const DASH = `${String(strip.bandEdge)} ${String(strip.bandEdge)}`;
const DASHED_MARKS = {
  start: { color: 'decor', width: strip.startMark },
  target: { color: 'text', width: strip.targetLine },
} as const;
const GRIP_HALF = strip.grip * HALF;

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
    backgroundColor: mixHex(
      theme.color.green,
      theme.color.surface2,
      intonationMix.bandRest,
    ),
  },
  bandHit: {
    backgroundColor: mixHex(
      theme.color.green,
      theme.color.surface2,
      intonationMix.bandHit,
    ),
  },
  mark: {
    position: 'absolute',
    width: strip.targetLine,
    marginLeft: -strip.targetLine * HALF,
  },
  startMark: { top: strip.markInset, bottom: strip.markInset },
  targetMark: { top: -strip.markInset, bottom: -strip.markInset },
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
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
    borderTopColor: theme.color.text,
  },
  grip: {
    position: 'absolute',
    top: '50%',
    left: size.tunerNeedle * HALF - GRIP_HALF,
    marginTop: -GRIP_HALF,
    width: strip.grip,
    height: strip.grip,
    borderRadius: radius.circle,
    borderWidth: strip.gripRing,
    backgroundColor: theme.color.text,
  },
  glow: {
    position: 'absolute',
    top: -strip.gripRing,
    left: -strip.gripRing,
    width: strip.grip,
    height: strip.grip,
    borderRadius: radius.circle,
    boxShadow: `0 0 ${String(size.pegGlowBlur)}px ${withAlpha(theme.color.accent, mix.pegGlow)}`,
  },
  ticks: { height: strip.tickHeight },
  tick: {
    ...textStyle(intonationText.tick),
    position: 'absolute',
    top: 0,
    color: theme.color.text2,
    transform: [{ translateX: '-50%' }],
  },
  tickStart: { left: 0, transform: [] },
  tickEnd: { right: 0, transform: [] },
  centreTick: {
    ...textStyle(intonationText.centreTick),
    color: theme.color.text,
  },
}));

function DashedMark({
  variant,
}: {
  readonly variant: keyof typeof DASHED_MARKS;
}) {
  const theme = useTheme();
  const look = DASHED_MARKS[variant];
  return (
    <Svg width="100%" height="100%">
      <Line
        x1="50%"
        x2="50%"
        y1="0"
        y2="100%"
        stroke={theme.color[look.color]}
        strokeWidth={look.width}
        strokeDasharray={DASH}
      />
    </Svg>
  );
}

function bandPlaceOf(result: StripResult) {
  return {
    left: asPercent(stripFraction(result.centreCents - result.band)),
    right: asPercent(1 - stripFraction(result.centreCents + result.band)),
  };
}

function StripTicks({ result }: { readonly result: StripResult | null }) {
  const styles = useStyles();
  if (result === null) {
    return (
      <View style={styles.ticks}>
        <Text style={[styles.tick, styles.tickStart]}>
          {STRIP_END_LABELS.flat}
        </Text>
        <Text style={[styles.tick, styles.tickEnd]}>
          {STRIP_END_LABELS.sharp}
        </Text>
      </View>
    );
  }
  const { centreCents, band } = result;
  return (
    <View style={styles.ticks}>
      <Text
        style={[
          styles.tick,
          { left: asPercent(stripFraction(centreCents - band)) },
        ]}
      >
        {bandEdgeLabel(band, -1)}
      </Text>
      <Text
        style={[
          styles.tick,
          styles.centreTick,
          { left: asPercent(stripFraction(centreCents)) },
        ]}
      >
        {CENTRE_LABEL}
      </Text>
      <Text
        style={[
          styles.tick,
          { left: asPercent(stripFraction(centreCents + band)) },
        ]}
      >
        {bandEdgeLabel(band, 1)}
      </Text>
    </View>
  );
}

export function DragStrip({
  grip,
  dragging,
  stripWidth,
  drag,
  listening,
  result,
  onNudge,
  onCheck,
}: DragStripProps) {
  const styles = useStyles();
  const theme = useTheme();
  const onLayout = useCallback(
    (event: LayoutChangeEvent) => {
      stripWidth.value = event.nativeEvent.layout.width;
    },
    [stripWidth],
  );
  const onAction = useCallback(
    (event: AccessibilityActionEvent) => {
      const action = event.nativeEvent.actionName;
      if (action === 'activate') onCheck();
      else onNudge(action === 'increment' ? NUDGE_CENTS : -NUDGE_CENTS);
    },
    [onCheck, onNudge],
  );
  const needleStyle = useAnimatedStyle(() => ({
    transform: [
      {
        translateX:
          stripFraction(grip.value) * stripWidth.value -
          size.tunerNeedle * HALF,
      },
    ],
  }));
  const ringStyle = useAnimatedStyle(() => ({
    borderColor: dragging.value > 0 ? theme.color.accent : theme.color.surface2,
  }));
  const glowStyle = useAnimatedStyle(() => ({ opacity: dragging.value }));
  const bandPlace = useMemo(
    () => (result === null ? null : bandPlaceOf(result)),
    [result],
  );
  const a11y = listening
    ? { accessibilityActions: ACTIONS, onAccessibilityAction: onAction }
    : {};

  return (
    <View>
      <GestureDetector gesture={drag}>
        <View
          accessible
          accessibilityRole="adjustable"
          accessibilityLabel={STRIP_LABEL}
          accessibilityHint={STRIP_HINT}
          accessibilityState={{ disabled: !listening }}
          style={styles.frame}
          {...a11y}
        >
          <View style={styles.strip} onLayout={onLayout}>
            {result === null ? null : (
              <>
                <View
                  style={[
                    styles.band,
                    result.inBand && styles.bandHit,
                    bandPlace,
                  ]}
                />
                <View
                  style={[
                    styles.mark,
                    styles.targetMark,
                    { left: asPercent(stripFraction(result.centreCents)) },
                  ]}
                >
                  <DashedMark variant="target" />
                </View>
              </>
            )}
            {listening ? (
              <View
                style={[
                  styles.mark,
                  styles.startMark,
                  { left: asPercent(stripFraction(0)) },
                ]}
              >
                <DashedMark variant="start" />
              </View>
            ) : null}
            <Animated.View style={[styles.needle, needleStyle]}>
              <View style={styles.cap} />
              <Animated.View style={[styles.grip, ringStyle]}>
                <Animated.View style={[styles.glow, glowStyle]} />
              </Animated.View>
            </Animated.View>
          </View>
        </View>
      </GestureDetector>
      <StripTicks result={result} />
    </View>
  );
}
