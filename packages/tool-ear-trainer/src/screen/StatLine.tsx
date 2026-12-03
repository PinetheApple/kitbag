import {
  createThemedStyles,
  earTrainerText,
  textStyle,
} from '@kitbag/core-design';
import { Text, View } from 'react-native';

import type { Tally } from '../logic/tally.ts';
import {
  RIGHT_LABEL,
  rightValue,
  STREAK_LABEL,
  streakValue,
} from './earText.ts';

const useStyles = createThemedStyles((theme) => ({
  line: { flexDirection: 'row', justifyContent: 'space-between' },
  label: { ...textStyle(earTrainerText.progress), color: theme.color.text2 },
  value: { color: theme.color.text },
}));

export function StatLine({ tally }: { readonly tally: Tally }) {
  const styles = useStyles();
  return (
    <View style={styles.line}>
      <Text style={styles.label}>
        {`${RIGHT_LABEL} `}
        <Text style={styles.value}>{rightValue(tally.right, tally.asked)}</Text>
      </Text>
      <Text style={styles.label}>
        {`${STREAK_LABEL} `}
        <Text style={styles.value}>
          {streakValue(tally.streak, tally.bestStreak)}
        </Text>
      </Text>
    </View>
  );
}
