import {
  createThemedStyles,
  LinearProgress,
  LiveLinearProgress,
  LiveText,
  space,
  textRoles,
  textStyle,
  wholeClock,
} from '@kitbag/core-design';
import { Text, View } from 'react-native';

import type { HoldSeconds } from '../logic.ts';
import { HOLD_LABEL, holdProgressText } from './singText.ts';
import type { HoldLive } from './holdLive.ts';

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
      <Text style={styles.value}>{wholeClock(seconds)}</Text>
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
      {listening ? (
        <LiveLinearProgress
          fraction={live.holdShare}
          accessibilityLabel={HOLD_LABEL}
        />
      ) : (
        <LinearProgress percent={0} accessibilityLabel={HOLD_LABEL} />
      )}
      <View style={styles.line}>
        <Total label="In band" seconds={inBandSeconds} />
        <Total label="Session" seconds={sessionSeconds} />
      </View>
    </View>
  );
}
