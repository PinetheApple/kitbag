import {
  Badge,
  Card,
  createThemedStyles,
  Icon,
  rowLineHeight,
  space,
  textRoles,
  textStyle,
  useTextIconScale,
  useTextScaled,
  useTheme,
} from '@kitbag/core-design';
import { creditLinkText } from '@kitbag/core-state';
import { useCallback } from 'react';
import { Linking, Pressable, Text, View } from 'react-native';

import {
  NO_TEMPO_NUMERAL,
  shownBpm,
  TEMPO_SHEET_A11Y_HINT,
  TYPE_TEMPO_HINT,
  type TempoLine,
} from '../logic/tempoLine.ts';

const useStyles = createThemedStyles((theme) => ({
  top: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: space.rowGap,
  },
  side: { flex: 1, gap: space.controlGap },
  captionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.controlGap,
  },
  sideOwnLine: { flexBasis: '100%' },
  numeral: {
    ...textStyle(textRoles.tempoNumeralTight),
    includeFontPadding: false,
    color: theme.color.text,
  },
  noTempo: { color: theme.color.text3 },
  caption: {
    flex: 1,
    ...textStyle(textRoles.tempoCaption),
    color: theme.color.text2,
  },
  line: {
    ...textStyle(textRoles.rowSubtitle),
    lineHeight: rowLineHeight.subtitle,
    color: theme.color.text2,
  },
  rung: textStyle(textRoles.rowSubtitleStrong),
  hint: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.chipGap,
  },
  hintText: {
    flexShrink: 1,
    ...textStyle(textRoles.rowSubtitle),
    lineHeight: rowLineHeight.subtitle,
    color: theme.color.text2,
  },
  credit: {
    ...textStyle(textRoles.rowSubtitle),
    lineHeight: rowLineHeight.subtitle,
    color: theme.color[theme.accentInk],
    textDecorationLine: 'underline',
  },
}));

export interface BpmCardProps {
  readonly bpm: number | null;
  readonly line: TempoLine;
  readonly newTrack: boolean;
  readonly onOpenTempo: () => void;
}

function TypeTempoHint() {
  const styles = useStyles();
  const theme = useTheme();
  const iconScale = useTextIconScale();
  return (
    <View style={styles.hint}>
      <Icon
        name="edit"
        size="action"
        color={theme.accentInk}
        scale={iconScale}
      />
      <Text style={styles.hintText}>{TYPE_TEMPO_HINT}</Text>
    </View>
  );
}

function CreditLink({
  name,
  url,
}: {
  readonly name: string;
  readonly url: string;
}) {
  const styles = useStyles();
  const open = useCallback(() => {
    Linking.openURL(url).catch(() => undefined);
  }, [url]);
  return (
    <Text
      accessibilityRole="link"
      accessibilityLabel={`Tempo from ${name}, open ${url}`}
      style={styles.credit}
      onPress={open}
    >
      {creditLinkText({ url })}
    </Text>
  );
}

export function BpmCard({ bpm, line, newTrack, onOpenTempo }: BpmCardProps) {
  const styles = useStyles();
  const scaled = useTextScaled();
  const numeral = bpm === null ? NO_TEMPO_NUMERAL : shownBpm(bpm);
  const spoken = `Tempo ${bpm === null ? 'not set' : `${numeral} BPM`}. ${line.lead}${line.rung}`;
  return (
    <Card>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={spoken}
        accessibilityHint={TEMPO_SHEET_A11Y_HINT}
        style={styles.top}
        onPress={onOpenTempo}
      >
        <Text style={[styles.numeral, bpm === null && styles.noTempo]}>
          {numeral}
        </Text>
        <View style={[styles.side, scaled && styles.sideOwnLine]}>
          <View style={styles.captionRow}>
            <Text style={styles.caption}>BPM</Text>
            {newTrack ? <Badge label="NEW TRACK" tone="accent" /> : null}
            {line.noTempo ? <Badge label="No tempo" tone="warning" /> : null}
          </View>
          <Text style={styles.line}>
            {line.lead}
            <Text style={styles.rung}>{line.rung}</Text>
            {line.tail}
          </Text>
          <TypeTempoHint />
        </View>
      </Pressable>
      {line.credit === null ? null : <CreditLink {...line.credit} />}
    </Card>
  );
}
