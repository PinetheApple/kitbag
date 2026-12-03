import {
  createThemedStyles,
  intonationHold,
  LiveText,
  radius,
  space,
  textRoles,
  textStyle,
} from '@kitbag/core-design';
import { Text, View } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';

import type { HoldSeconds } from '../logic.ts';
import { clockText, HOLD_LABEL, holdProgressText } from './singText.ts';
import type { HoldLive } from './holdLive.ts';

const PERCENT = 100;

const useStyles = createThemedStyles((theme) => ({
  body: { gap: space.chipGap },
  line: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  muted: { ...textStyle(textRoles.editValue), color: theme.color.text2 },
  value: { ...textStyle(textRoles.editValue), color: theme.color.text },
  liveSlot: { flex: 1 },
  bar: {
    height: intonationHold.barHeight,
    borderRadius: radius.sweepTrack,
    backgroundColor: theme.color.surface3,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: radius.sweepTrack,
    backgroundColor: theme.color.accent,
  },
}));

export interface HoldProgressProps {
  readonly listening: boolean;
  readonly holdSeconds: HoldSeconds;
  readonly inBandSeconds: number;
  readonly sessionSeconds: number;
  readonly live: HoldLive;
}

function Total({
  label,
  seconds,
}: {
  readonly label: string;
  readonly seconds: number;
}) {
  const styles = useStyles();
  return (
    <Text style={styles.muted}>
      {`${label} `}
      <Text style={styles.value}>{clockText(seconds)}</Text>
    </Text>
  );
}

export function HoldProgress({
  listening,
  holdSeconds,
  inBandSeconds,
  sessionSeconds,
  live,
}: HoldProgressProps) {
  const styles = useStyles();
  const { holdShare } = live;
  const fill = useAnimatedStyle(() => ({
    width: `${String(Math.min(1, Math.max(0, listening ? holdShare.value : 0)) * PERCENT)}%`,
  }));
  return (
    <View style={styles.body}>
      <View style={styles.line}>
        {listening ? (
          <>
            <LiveText
              text={live.holdLabel}
              role="editValue"
              color="text2"
              align="left"
              style={styles.liveSlot}
            />
            <LiveText text={live.holdText} role="editValue" align="right" />
          </>
        ) : (
          <>
            <Text style={styles.muted}>{HOLD_LABEL}</Text>
            <Text style={styles.value}>{holdProgressText(0, holdSeconds)}</Text>
          </>
        )}
      </View>
      <View style={styles.bar}>
        <Animated.View style={[styles.fill, fill]} />
      </View>
      <View style={styles.line}>
        <Total label="In band" seconds={inBandSeconds} />
        <Total label="Session" seconds={sessionSeconds} />
      </View>
    </View>
  );
}
