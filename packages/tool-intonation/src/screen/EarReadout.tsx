import {
  createThemedStyles,
  Icon,
  space,
  textRoles,
  textStyle,
  type ColorToken,
  type IconName,
  useTheme,
} from '@kitbag/core-design';
import { useMemo } from 'react';
import { Text, View } from 'react-native';

import { READOUT_MAX_FONT_SCALE } from './look.ts';

export type ReadoutTone = 'muted' | 'live' | 'inBand' | 'outOfBand';

export interface EarReadoutProps {
  readonly value: string;
  readonly caption: string;
  readonly tone: ReadoutTone;
  readonly glyph?: IconName | undefined;
}

const VALUE_COLOR: Readonly<Record<ReadoutTone, ColorToken>> = {
  muted: 'text3',
  live: 'text',
  inBand: 'greenInk',
  outOfBand: 'redInk',
};

const GLYPH_COLOR: Readonly<Record<ReadoutTone, ColorToken>> = {
  muted: 'text3',
  live: 'text2',
  inBand: 'green',
  outOfBand: 'red',
};

const useStyles = createThemedStyles((theme) => ({
  readout: { alignItems: 'center', gap: space.rowGap },
  value: { ...textStyle(textRoles.tunerNote), textAlign: 'center' },
  captionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    flexWrap: 'wrap',
    gap: space.chipGap,
  },
  caption: {
    ...textStyle(textRoles.tunerCaption),
    textTransform: 'uppercase',
    textAlign: 'center',
    color: theme.color.text2,
  },
  mutedCaption: { color: theme.color.text3 },
}));

export function EarReadout({ value, caption, tone, glyph }: EarReadoutProps) {
  const styles = useStyles();
  const theme = useTheme();
  const ink = useMemo(
    () => ({ color: theme.color[VALUE_COLOR[tone]] }),
    [theme, tone],
  );
  return (
    <View
      accessible
      accessibilityRole="text"
      accessibilityLiveRegion="polite"
      accessibilityLabel={`${value}, ${caption}`}
      style={styles.readout}
    >
      <Text
        maxFontSizeMultiplier={READOUT_MAX_FONT_SCALE}
        style={[styles.value, ink]}
      >
        {value}
      </Text>
      <View style={styles.captionRow}>
        <Text style={[styles.caption, tone === 'muted' && styles.mutedCaption]}>
          {caption}
        </Text>
        {glyph === undefined ? null : (
          <Icon name={glyph} size="action" color={GLYPH_COLOR[tone]} />
        )}
      </View>
    </View>
  );
}

