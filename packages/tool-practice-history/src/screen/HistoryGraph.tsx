import {
  createThemedStyles,
  practiceHistory,
  practiceHistoryText,
  radii,
  size,
  textStyle,
} from '@kitbag/core-design';
import type {
  PracticeGraphBar,
  PracticeGrouping,
} from '@kitbag/core-plugin-api';
import { useCallback } from 'react';
import { Pressable, Text, View } from 'react-native';

import { usePracticeHistoryTool } from '../context.ts';
import { graphCaption, graphLabels } from '../text/historyText.ts';

const useStyles = createThemedStyles((theme) => ({
  card: {
    gap: practiceHistory.graphGap,
    paddingTop: practiceHistory.graphTop,
    paddingHorizontal: practiceHistory.graphH,
    paddingBottom: practiceHistory.graphBottom,
    borderRadius: radii.card,
    borderWidth: size.stroke,
    borderColor: theme.color.line,
    backgroundColor: theme.color.surface1,
  },
  bars: {
    height: practiceHistory.barsHeight,
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: practiceHistory.barGap,
  },
  slot: { flex: 1, height: '100%', justifyContent: 'flex-end' },
  bar: {
    borderRadius: practiceHistory.barRadius,
    backgroundColor: theme.color.text2,
  },
  labels: { flexDirection: 'row', gap: practiceHistory.barGap },
  label: {
    ...textStyle(practiceHistoryText.graphLabel),
    flex: 1,
    textAlign: 'center',
    color: theme.color.text3,
  },
  now: {
    ...textStyle(practiceHistoryText.graphLabelNow),
    color: theme.color.text,
  },
  caption: {
    ...textStyle(practiceHistoryText.graphCaption),
    color: theme.color.text2,
  },
}));

function barHeight(seconds: number, most: number): number {
  if (most === 0) return practiceHistory.barMinHeight;
  return Math.max(
    practiceHistory.barMinHeight,
    (seconds / most) * practiceHistory.barsHeight,
  );
}

interface BarProps {
  readonly bar: PracticeGraphBar;
  readonly most: number;
  readonly onPress: (start: Date) => void;
}

function Bar({ bar, most, onPress }: BarProps) {
  const styles = useStyles();
  const { text } = usePracticeHistoryTool().host.practice;
  const press = useCallback(() => {
    onPress(bar.start);
  }, [onPress, bar.start]);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${text.dates.dayMonth(bar.start)}, ${text.formatDuration(bar.seconds)}`}
      disabled={bar.seconds === 0}
      style={styles.slot}
      onPress={press}
    >
      <View style={[styles.bar, { height: barHeight(bar.seconds, most) }]} />
    </Pressable>
  );
}

export interface HistoryGraphProps {
  readonly bars: readonly PracticeGraphBar[];
  readonly grouping: PracticeGrouping;
  readonly onBarPress: (start: Date) => void;
}

export function HistoryGraph({
  bars,
  grouping,
  onBarPress,
}: HistoryGraphProps) {
  const styles = useStyles();
  const { practice } = usePracticeHistoryTool().host;
  const most = practice.longestBar(bars);
  const labels = graphLabels(practice, bars, grouping);
  return (
    <View style={styles.card}>
      <View style={styles.bars}>
        {bars.map((bar) => (
          <Bar
            key={bar.start.getTime()}
            bar={bar}
            most={most}
            onPress={onBarPress}
          />
        ))}
      </View>
      <View
        style={styles.labels}
        importantForAccessibility="no-hide-descendants"
      >
        {bars.map((bar, index) => (
          <Text
            key={bar.start.getTime()}
            numberOfLines={1}
            style={[styles.label, bar.current && styles.now]}
          >
            {labels[index]}
          </Text>
        ))}
      </View>
      <Text style={styles.caption}>
        {graphCaption(practice, bars, grouping)}
      </Text>
    </View>
  );
}
