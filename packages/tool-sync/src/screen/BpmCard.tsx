import {
  Badge,
  Card,
  createThemedStyles,
  Icon,
  iconSizes,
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
import {
  Linking,
  Pressable,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';

import {
  NO_TEMPO_NUMERAL,
  shownBpm,
  type TempoLine,
} from '../logic/tempoLine.ts';

export const TYPE_TEMPO_HINT = 'Tap to type a tempo';
export const TEMPO_SHEET_A11Y_HINT =
  'Opens the tempo sheet to type, tap, halve or double it';

const hintGlyphTop = (fontScale: number, iconScale: number): number =>
  (rowLineHeight.subtitle * fontScale - iconSizes.action * iconScale) / 2;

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
    alignItems: 'flex-start',
    gap: space.chipGap,
  },
  hintText: { flexShrink: 1 },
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
  const { fontScale } = useWindowDimensions();
  return (
    <View style={styles.hint}>
      <View style={{ marginTop: hintGlyphTop(fontScale, iconScale) }}>
        <Icon
          name="edit"
          size="action"
          color={theme.accentInk}
          scale={iconScale}
        />
      </View>
      <Text style={[styles.line, styles.hintText]}>{TYPE_TEMPO_HINT}</Text>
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
