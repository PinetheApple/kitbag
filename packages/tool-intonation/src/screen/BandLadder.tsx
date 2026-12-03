import {
  createThemedStyles,
  Icon,
  inset,
  radius,
  size,
  space,
  textRoles,
  textStyle,
} from '@kitbag/core-design';
import { Text, View } from 'react-native';

import { BAND_LADDER_CENTS, type BandCents } from '../logic.ts';
import { bandLabel } from './earText.ts';

type Step = 'passed' | 'current' | 'ahead';

const useStyles = createThemedStyles((theme) => ({
  ladder: {
    flexDirection: 'row',
    justifyContent: 'center',
    flexWrap: 'wrap',
    gap: space.chipGap,
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.inlineKeyGap,
    paddingVertical: inset.badgeV,
    paddingHorizontal: inset.badgeH,
    borderRadius: radius.badge,
    borderWidth: size.stroke,
    borderColor: theme.color.line,
    backgroundColor: theme.color.surface2,
  },
  label: { ...textStyle(textRoles.badge), color: theme.color.text2 },
  passed: { borderColor: theme.feedback.success.badgeBorder },
  passedLabel: { color: theme.feedback.success.ink },
  current: {
    borderColor: theme.color.accentDim,
    backgroundColor: theme.activeControlFill,
  },
  currentLabel: { color: theme.color[theme.accentInk] },
}));

const STEP_WORD: Readonly<Record<Step, string>> = {
  passed: 'passed',
  current: 'current band',
  ahead: 'ahead',
};

function stepOf(band: BandCents, current: BandCents): Step {
  if (band === current) return 'current';
  return band > current ? 'passed' : 'ahead';
}

export function BandLadder({ current }: { readonly current: BandCents }) {
  const styles = useStyles();
  return (
    <View style={styles.ladder}>
      {BAND_LADDER_CENTS.map((band) => {
        const step = stepOf(band, current);
        const label = bandLabel(band);
        return (
          <View
            key={band}
            accessible
            accessibilityRole="text"
            accessibilityLabel={`${label}, ${STEP_WORD[step]}`}
            style={[
              styles.badge,
              step === 'passed' && styles.passed,
              step === 'current' && styles.current,
            ]}
          >
            {step === 'passed' ? (
              <Icon name="check" size="checkMark" color="green" />
            ) : null}
            <Text
              style={[
                styles.label,
                step === 'passed' && styles.passedLabel,
                step === 'current' && styles.currentLabel,
              ]}
            >
              {label}
            </Text>
          </View>
        );
      })}
    </View>
  );
}
