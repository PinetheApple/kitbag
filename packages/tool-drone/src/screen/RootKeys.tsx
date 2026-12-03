import {
  createThemedStyles,
  hitBoxStyle,
  hitExtension,
  minTouchTargetDp,
  pitchKey,
  pitchKeyText,
  size,
  textStyle,
} from '@kitbag/core-design';
import { CHROMATIC_NAMES, type ChromaticName } from '@kitbag/core-theory';
import { useCallback } from 'react';
import { Pressable, Text, View } from 'react-native';

import { ROW_LABEL } from './droneCopy.ts';

const KEY_HIT_BOX = hitBoxStyle(
  hitExtension(minTouchTargetDp, pitchKey.height, {
    top: pitchKey.gap,
    bottom: pitchKey.gap,
  }),
);
const KEYS = CHROMATIC_NAMES.map((name, pitchClass) => ({ name, pitchClass }));
const ROWS = Array.from({ length: KEYS.length / pitchKey.columns }, (_, row) =>
  KEYS.slice(row * pitchKey.columns, (row + 1) * pitchKey.columns),
);

const useStyles = createThemedStyles((theme) => ({
  grid: { gap: pitchKey.gap },
  row: { flexDirection: 'row', gap: pitchKey.gap },
  cell: { ...KEY_HIT_BOX, flex: 1, minWidth: 0 },
  key: {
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
      style={styles.cell}
      onPress={press}
    >
      <View style={[styles.key, selected && styles.keyOn]}>
        <Text style={[styles.label, selected && styles.labelOn]}>{name}</Text>
      </View>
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
