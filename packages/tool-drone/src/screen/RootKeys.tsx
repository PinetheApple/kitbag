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

import { CHROMATIC_NAMES, type ChromaticName } from '../toneHost.ts';
import { ROW_LABEL } from './droneCopy.ts';

const KEY_HIT_SLOP = hitSlopFor(pitchKey.height, pitchKey.gap);
const KEYS = CHROMATIC_NAMES.map((name, pitchClass) => ({ name, pitchClass }));
const ROWS = Array.from({ length: KEYS.length / pitchKey.columns }, (_, row) =>
  KEYS.slice(row * pitchKey.columns, (row + 1) * pitchKey.columns),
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
  readonly name: ChromaticName;
  readonly pitchClass: number;
  readonly selected: boolean;
  readonly onSelect: (pitchClass: number) => void;
}

function RootKey({ name, pitchClass, selected, onSelect }: RootKeyProps) {
  const styles = useStyles();
  const press = useCallback(() => {
    onSelect(pitchClass);
  }, [onSelect, pitchClass]);
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityLabel={name}
      accessibilityState={{ checked: selected }}
      hitSlop={KEY_HIT_SLOP}
      style={[styles.key, selected && styles.keyOn]}
      onPress={press}
    >
      <Text style={[styles.label, selected && styles.labelOn]}>{name}</Text>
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
      {ROWS.map((keys, row) => (
        <View key={row} style={styles.row}>
          {keys.map((key) => (
            <RootKey
              key={key.name}
              name={key.name}
              pitchClass={key.pitchClass}
              selected={key.pitchClass === pitchClass}
              onSelect={onSelect}
            />
          ))}
        </View>
      ))}
    </View>
  );
}
