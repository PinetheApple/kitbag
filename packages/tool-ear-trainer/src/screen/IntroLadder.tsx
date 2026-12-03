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

import type { IntroStep } from '../logic/intro.ts';

type StepState = 'played' | 'sounding' | 'ahead';

const STEP_WORDS: Readonly<Record<StepState, string>> = {
  played: 'played',
  sounding: 'sounding',
  ahead: 'ahead',
};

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
  sounding: {
    borderColor: theme.color.accentDim,
    backgroundColor: theme.activeControlFill,
  },
  label: { ...textStyle(textRoles.badge), color: theme.color.text2 },
  soundingLabel: { color: theme.color[theme.accentInk] },
}));

function stateOf(step: number, at: number): StepState {
  if (step < at) return 'played';
  return step === at ? 'sounding' : 'ahead';
}

export interface IntroLadderProps {
  readonly steps: readonly IntroStep[];
  readonly at: number;
}

export function IntroLadder({ steps, at }: IntroLadderProps) {
  const styles = useStyles();
  return (
    <View style={styles.ladder}>
      {steps.map((step, index) => {
        const state = stateOf(index, at);
        return (
          <View
            key={index}
            accessible
            accessibilityRole="text"
            accessibilityLabel={`${step.label}, ${STEP_WORDS[state]}`}
            style={[styles.badge, state === 'sounding' && styles.sounding]}
          >
            {state === 'played' ? (
              <Icon name="check" size="checkMark" color="text2" />
            ) : null}
            <Text
              style={[
                styles.label,
                state === 'sounding' && styles.soundingLabel,
              ]}
            >
              {step.label}
            </Text>
          </View>
        );
      })}
    </View>
  );
}
