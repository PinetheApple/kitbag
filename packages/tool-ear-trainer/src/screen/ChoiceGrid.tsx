import {
  createThemedStyles,
  earTrainerKeys,
  earTrainerText,
  textStyle,
} from '@kitbag/core-design';
import { useCallback } from 'react';
import { Pressable, Text, View } from 'react-native';

import { fillerCount, rowsOf } from './rows.ts';

export interface Choice {
  readonly value: string;
  readonly label: string;
  readonly accessibilityLabel: string;
  readonly on: boolean;
}

const useStyles = createThemedStyles((theme) => ({
  grid: { gap: earTrainerKeys.gap },
  row: { flexDirection: 'row', gap: earTrainerKeys.gap },
  filler: { flex: 1 },
  key: {
    flex: 1,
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
      style={[styles.key, choice.on && styles.keyOn, off && styles.keyOff]}
      onPress={press}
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
  return (
    <View
      accessibilityRole={role === 'radio' ? 'radiogroup' : 'none'}
      accessibilityLabel={accessibilityLabel}
      style={styles.grid}
    >
      {rowsOf(choices, columns).map((row, r) => (
        <View key={r} style={styles.row}>
          {row.map((choice) => (
            <ChoiceKey
              key={choice.value}
              choice={choice}
              role={role}
              onPress={onPress}
            />
          ))}
          {Array.from({ length: fillerCount(row, columns) }, (_, f) => (
            <View key={`filler-${String(f)}`} style={styles.filler} />
          ))}
        </View>
      ))}
    </View>
  );
}
