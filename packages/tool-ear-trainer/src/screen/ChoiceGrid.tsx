import {
  createThemedStyles,
  earTrainerKeys,
  earTrainerText,
  hitBoxStyle,
  hitSlopFor,
  textStyle,
} from '@kitbag/core-design';
import { useCallback } from 'react';
import { Pressable, Text, View } from 'react-native';

import { PaddedRows } from './PaddedRows.tsx';

export interface Choice {
  readonly value: string;
  readonly label: string;
  readonly accessibilityLabel: string;
  readonly on: boolean;
}

const KEY_REACH = hitSlopFor(earTrainerKeys.keyHeight, earTrainerKeys.gap);
const KEY_HIT_BOX = hitBoxStyle({
  top: KEY_REACH,
  right: 0,
  bottom: KEY_REACH,
  left: 0,
});

function choiceKey(choice: Choice): string {
  return choice.value;
}

const useStyles = createThemedStyles((theme) => ({
  grid: { gap: earTrainerKeys.gap },
  hit: { flex: 1, ...KEY_HIT_BOX },
  key: {
    height: earTrainerKeys.keyHeight,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: earTrainerKeys.keyRadius,
    borderWidth: earTrainerKeys.border,
    borderColor: theme.color.line,
    backgroundColor: theme.color.surface1,
  },
  keyOn: {
    borderColor: theme.color.accentDim,
    backgroundColor: theme.activeControlFill,
  },
  keyOff: { backgroundColor: theme.color.surface2 },
  label: { ...textStyle(earTrainerText.key), color: theme.color.text },
  labelOn: { color: theme.color[theme.accentInk] },
  labelOff: { color: theme.color.text3 },
}));

interface ChoiceKeyProps {
  readonly choice: Choice;
  readonly role: 'radio' | 'checkbox';
  readonly onPress: (value: string) => void;
}

function ChoiceKey({ choice, role, onPress }: ChoiceKeyProps) {
  const styles = useStyles();
  const press = useCallback(() => {
    onPress(choice.value);
  }, [onPress, choice.value]);
  const off = role === 'checkbox' && !choice.on;
  return (
    <Pressable
      accessibilityRole={role}
      accessibilityLabel={choice.accessibilityLabel}
      accessibilityState={{ checked: choice.on }}
      style={styles.hit}
      onPress={press}
    >
      <View
        style={[styles.key, choice.on && styles.keyOn, off && styles.keyOff]}
      >
        <Text
          style={[
            styles.label,
            choice.on && styles.labelOn,
            off && styles.labelOff,
          ]}
        >
          {choice.label}
        </Text>
      </View>
    </Pressable>
  );
}

export interface ChoiceGridProps {
  readonly choices: readonly Choice[];
  readonly columns: number;
  readonly role: 'radio' | 'checkbox';
  readonly accessibilityLabel: string;
  readonly onPress: (value: string) => void;
}

export function ChoiceGrid({
  choices,
  columns,
  role,
  accessibilityLabel,
  onPress,
}: ChoiceGridProps) {
  const styles = useStyles();
  const renderChoice = useCallback(
    (choice: Choice) => (
      <ChoiceKey choice={choice} role={role} onPress={onPress} />
    ),
    [role, onPress],
  );
  return (
    <View
      accessibilityRole={role === 'radio' ? 'radiogroup' : 'none'}
      accessibilityLabel={accessibilityLabel}
      style={styles.grid}
    >
      <PaddedRows
        items={choices}
        columns={columns}
        gap={earTrainerKeys.gap}
        keyOf={choiceKey}
        renderItem={renderChoice}
      />
    </View>
  );
}
