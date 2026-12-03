import {
  createThemedStyles,
  earTrainerText,
  Icon,
  space,
  textRoles,
  textStyle,
  typography,
} from '@kitbag/core-design';
import { Text, View } from 'react-native';

import { QUESTION_HEADLINE } from './earText.ts';
import type { Readout } from './quizView.ts';

const useStyles = createThemedStyles((theme) => ({
  readout: { alignItems: 'center', gap: space.rowGap },
  headline: {
    ...textStyle(typography.headline),
    color: theme.color.text,
    textAlign: 'center',
  },
  intro: {
    ...textStyle(textRoles.fieldLabel),
    color: theme.color.text2,
    textAlign: 'center',
  },
  value: {
    ...textStyle(earTrainerText.readoutValue),
    color: theme.color.text,
  },
  valueRight: { color: theme.color.greenInk },
  captionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.chipGap,
  },
  caption: {
    ...textStyle(earTrainerText.readoutCaption),
    color: theme.color.text2,
  },
  hint: {
    ...textStyle(textRoles.sheetHint),
    color: theme.color.text2,
    textAlign: 'center',
  },
}));

export function QuizReadout({ readout }: { readonly readout: Readout }) {
  const styles = useStyles();
  if (readout.kind === 'blank') return null;
  if (readout.kind === 'prompt') {
    return (
      <View style={styles.readout}>
        <Text style={styles.headline}>{readout.headline}</Text>
        <Text style={styles.intro}>{readout.intro}</Text>
      </View>
    );
  }
  if (readout.kind === 'question' || readout.kind === 'intro') {
    const headline =
      readout.kind === 'intro' ? readout.headline : QUESTION_HEADLINE;
    return (
      <View accessibilityLiveRegion="polite" style={styles.readout}>
        <Text style={styles.headline}>{headline}</Text>
        <View style={styles.captionRow}>
          <Text style={styles.caption}>{readout.caption}</Text>
          <Icon name="sound" size="action" color="text2" />
        </View>
      </View>
    );
  }
  return (
    <View accessibilityLiveRegion="polite" style={styles.readout}>
      <Text style={[styles.value, readout.right && styles.valueRight]}>
        {readout.value}
      </Text>
      <View style={styles.captionRow}>
        <Text style={styles.caption}>{readout.caption}</Text>
        <Icon
          name={readout.right ? 'success' : 'failure'}
          size="action"
          color={readout.right ? 'green' : 'red'}
        />
      </View>
      {readout.hint === null ? null : (
        <Text style={styles.hint}>{readout.hint}</Text>
      )}
    </View>
  );
}
