import {
  createThemedStyles,
  LiveText,
  space,
  TuneDirectionIcon,
  useTheme,
} from '@kitbag/core-design';
import { View } from 'react-native';
import Animated, {
  useAnimatedProps,
  useAnimatedStyle,
} from 'react-native-reanimated';

import { EarReadout } from './EarReadout.tsx';
import type { HoldLive } from './holdLive.ts';

const useStyles = createThemedStyles(() => ({
  readout: { alignItems: 'center', gap: space.rowGap },
  captionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.chipGap,
  },
  caption: { textTransform: 'uppercase' },
}));

export interface HoldReadoutProps {
  readonly listening: boolean;
  readonly note: string;
  readonly idleCaption: string;
  readonly live: HoldLive;
}

function LiveReadout({ live }: { readonly live: HoldLive }) {
  const styles = useStyles();
  const { color } = useTheme();
  const { heard, label } = live;
  const noteColor = useAnimatedStyle(() => ({
    color: heard.value > 0 ? color.text : color.text3,
  }));
  const captionColor = useAnimatedStyle(() => ({
    color: heard.value > 0 ? color.text2 : color.text3,
  }));
  const spoken = useAnimatedProps(() => ({ accessibilityLabel: label.value }));
  return (
    <Animated.View
      accessible
      accessibilityRole="text"
      accessibilityLiveRegion="polite"
      animatedProps={spoken}
      style={styles.readout}
    >
      <LiveText text={live.value} role="tunerNote" style={noteColor} />
      <View style={styles.captionRow}>
        <LiveText
          text={live.caption}
          role="tunerCaption"
          style={[styles.caption, captionColor]}
        />
        <TuneDirectionIcon direction={live.direction} size="action" />
      </View>
    </Animated.View>
  );
}

export function HoldReadout({
  listening,
  note,
  idleCaption,
  live,
}: HoldReadoutProps) {
  if (!listening)
    return <EarReadout value={note} caption={idleCaption} tone="muted" />;
  return <LiveReadout live={live} />;
}
