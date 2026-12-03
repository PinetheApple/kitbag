import {
  createThemedStyles,
  earTrainerPad,
  earTrainerText,
  Icon,
  size,
  textStyle,
} from '@kitbag/core-design';
import type { Degree } from '@kitbag/core-plugin-api';
import { useCallback } from 'react';
import { Pressable, Text, View } from 'react-native';

import { HEAR_AGAIN, RESULT_WORDS } from './earText.ts';
import type { PadCellView } from './quizView.ts';
import { fillerCount, rowsOf } from './rows.ts';

type PadItem =
  | { readonly kind: 'degree'; readonly view: PadCellView }
  | { readonly kind: 'again' };

const AGAIN_ITEM: PadItem = { kind: 'again' };

const useStyles = createThemedStyles((theme) => ({
  pad: { gap: earTrainerPad.gap },
  row: { flexDirection: 'row', gap: earTrainerPad.gap },
  filler: { flex: 1 },
  cell: {
    flex: 1,
    height: earTrainerPad.cellHeight,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: earTrainerPad.cellRadius,
    borderWidth: size.stroke,
    borderColor: theme.color.line,
    backgroundColor: theme.color.surface1,
  },
  again: { backgroundColor: theme.color.surface2 },
  off: { opacity: earTrainerPad.outOfPlay },
  right: {
    borderWidth: earTrainerPad.resultRing,
    borderColor: theme.color.green,
  },
  wrong: {
    borderWidth: earTrainerPad.resultRing,
    borderColor: theme.color.red,
  },
  mark: {
    position: 'absolute',
    top: earTrainerPad.markInset,
    right: earTrainerPad.markInset,
  },
  degree: { ...textStyle(earTrainerText.padDegree), color: theme.color.text },
  name: { ...textStyle(earTrainerText.padName), color: theme.color.text2 },
}));

interface DegreeKeyProps {
  readonly view: PadCellView;
  readonly onAnswer: (degree: Degree) => void;
}

function DegreeKey({ view, onAnswer }: DegreeKeyProps) {
  const styles = useStyles();
  const { cell, mark, disabled } = view;
  const press = useCallback(() => {
    onAnswer(cell.degree);
  }, [onAnswer, cell.degree]);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${cell.label}, ${cell.name}`}
      accessibilityState={{ disabled }}
      {...(mark === null
        ? {}
        : { accessibilityValue: { text: RESULT_WORDS[mark] } })}
      disabled={disabled}
      style={[
        styles.cell,
        !cell.inPlay && styles.off,
        mark === null ? null : styles[mark],
      ]}
      onPress={press}
    >
      {mark === null ? null : (
        <View style={styles.mark}>
          <Icon
            name={mark === 'right' ? 'success' : 'failure'}
            size="control"
            color={mark === 'right' ? 'green' : 'red'}
          />
        </View>
      )}
      <Text style={styles.degree}>{cell.label}</Text>
      <Text style={styles.name}>{cell.name}</Text>
    </Pressable>
  );
}

interface HearAgainKeyProps {
  readonly enabled: boolean;
  readonly onPress: () => void;
}

function HearAgainKey({ enabled, onPress }: HearAgainKeyProps) {
  const styles = useStyles();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={HEAR_AGAIN}
      accessibilityState={{ disabled: !enabled }}
      disabled={!enabled}
      style={[styles.cell, styles.again]}
      onPress={onPress}
    >
      <Icon name="play" size="sheetButton" color="text" />
      <Text style={styles.name}>{HEAR_AGAIN}</Text>
    </Pressable>
  );
}

export interface AnswerPadProps {
  readonly cells: readonly PadCellView[];
  readonly canHearAgain: boolean;
  readonly onAnswer: (degree: Degree) => void;
  readonly onHearAgain: () => void;
}

export function AnswerPad({
  cells,
  canHearAgain,
  onAnswer,
  onHearAgain,
}: AnswerPadProps) {
  const styles = useStyles();
  const items: readonly PadItem[] = [
    ...cells.map((view): PadItem => ({ kind: 'degree', view })),
    AGAIN_ITEM,
  ];
  const rows = rowsOf(items, earTrainerPad.columns);
  return (
    <View style={styles.pad}>
      {rows.map((row, r) => (
        <View key={r} style={styles.row}>
          {row.map((item) =>
            item.kind === 'again' ? (
              <HearAgainKey
                key="again"
                enabled={canHearAgain}
                onPress={onHearAgain}
              />
            ) : (
              <DegreeKey
                key={item.view.cell.degree}
                view={item.view}
                onAnswer={onAnswer}
              />
            ),
          )}
          {Array.from(
            { length: fillerCount(row, earTrainerPad.columns) },
            (_, f) => (
              <View key={`filler-${String(f)}`} style={styles.filler} />
            ),
          )}
        </View>
      ))}
    </View>
  );
}
