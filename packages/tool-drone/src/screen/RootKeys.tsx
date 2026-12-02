import {
  createThemedStyles,
  hitSlopFor,
  pitchKey,
  pitchKeyText,
  size,
  textStyle,
} from '@kitbag/core-design';
import { useCallback } from 'react';
import { Pressable, Text, View } from 'react-native';

import { KEY_TONICS, type KeyTonic } from '../toneHost.ts';
import { ROW_LABEL } from './droneCopy.ts';

const KEY_HIT_SLOP = hitSlopFor(pitchKey.height, pitchKey.gap);
const ROWS = Array.from(
  { length: KEY_TONICS.length / pitchKey.columns },
  (_, row) =>
    KEY_TONICS.slice(row * pitchKey.columns, (row + 1) * pitchKey.columns),
);

const useStyles = createThemedStyles((theme) => ({
  grid: { gap: pitchKey.gap },
  row: { flexDirection: 'row', gap: pitchKey.gap },
  key: {
    flex: 1,
    minWidth: 0,
    height: pitchKey.height,
    borderRadius: pitchKey.radius,
    borderWidth: size.stroke,
    borderColor: theme.color.line,
    backgroundColor: theme.color.surface1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  keyOn: {
    borderColor: theme.color.accentDim,
    backgroundColor: theme.activeControlFill,
  },
  label: { ...textStyle(pitchKeyText), color: theme.color.text },
  labelOn: { color: theme.color[theme.accentInk] },
}));

interface RootKeyProps {
  readonly tonic: KeyTonic;
  readonly pitchClass: number;
  readonly selected: boolean;
  readonly onSelect: (pitchClass: number) => void;
}

function RootKey({ tonic, pitchClass, selected, onSelect }: RootKeyProps) {
  const styles = useStyles();
  const press = useCallback(() => {
    onSelect(pitchClass);
  }, [onSelect, pitchClass]);
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityLabel={tonic}
      accessibilityState={{ checked: selected }}
      hitSlop={KEY_HIT_SLOP}
      style={[styles.key, selected && styles.keyOn]}
      onPress={press}
    >
      <Text style={[styles.label, selected && styles.labelOn]}>{tonic}</Text>
    </Pressable>
  );
}

export interface RootKeysProps {
  readonly pitchClass: number;
  readonly onSelect: (pitchClass: number) => void;
}

export function RootKeys({ pitchClass, onSelect }: RootKeysProps) {
  const styles = useStyles();
  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel={ROW_LABEL.root}
      style={styles.grid}
    >
      {ROWS.map((tonics, row) => (
        <View key={row} style={styles.row}>
          {tonics.map((tonic, column) => {
            const at = row * pitchKey.columns + column;
            return (
              <RootKey
                key={tonic}
                tonic={tonic}
                pitchClass={at}
                selected={at === pitchClass}
                onSelect={onSelect}
              />
            );
          })}
        </View>
      ))}
    </View>
  );
}
