import {
  createThemedStyles,
  earTrainerKeys,
  earTrainerPad,
  earTrainerText,
  Icon,
  textStyle,
} from '@kitbag/core-design';
import type { Degree } from '@kitbag/core-theory';
import { useCallback } from 'react';
import { Pressable, Text, View } from 'react-native';

import { HEAR_AGAIN, RESULT_WORDS, SOUNDING } from './earText.ts';
import { litStyles } from './litStyle.ts';
import { PaddedRows } from './PaddedRows.tsx';
import type { HearAgainState, PadCellView } from './quizView.ts';

type PadItem =
  | { readonly kind: 'degree'; readonly view: PadCellView }
  | { readonly kind: 'again' };

const AGAIN_ITEM: PadItem = { kind: 'again' };

function padKey(item: PadItem): string | number {
  return item.kind === 'again' ? item.kind : item.view.cell.degree;
}

const useStyles = createThemedStyles((theme) => ({
  pad: { gap: earTrainerPad.gap },
  cell: {
    flex: 1,
    height: earTrainerPad.cellHeight,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: earTrainerPad.cellRadius,
    borderWidth: earTrainerKeys.border,
    borderColor: theme.color.line,
    backgroundColor: theme.color.surface1,
  },
  again: { backgroundColor: theme.color.surface2 },
  ...litStyles(theme),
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
  readonly onDegree: (degree: Degree) => void;
}

function accessibilityTextOf({ mark, sounding }: PadCellView): string | null {
  if (sounding) return SOUNDING;
  return mark === null ? null : RESULT_WORDS[mark];
}

function DegreeKey({ view, onDegree }: DegreeKeyProps) {
  const styles = useStyles();
  const { cell, mark, disabled, sounding } = view;
  const value = accessibilityTextOf(view);
  const press = useCallback(() => {
    onDegree(cell.degree);
  }, [onDegree, cell.degree]);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${cell.label}, ${cell.name}`}
      accessibilityState={{ disabled }}
      {...(value === null ? {} : { accessibilityValue: { text: value } })}
      disabled={disabled}
      style={[
        styles.cell,
        !cell.inPlay && styles.off,
        sounding && styles.lit,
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
      <Text style={[styles.degree, sounding && styles.litInk]}>
        {cell.label}
      </Text>
      <Text style={[styles.name, sounding && styles.litInk]}>{cell.name}</Text>
    </Pressable>
  );
}

interface HearAgainKeyProps {
  readonly state: HearAgainState;
  readonly onPress: () => void;
}

function HearAgainKey({ state, onPress }: HearAgainKeyProps) {
  const styles = useStyles();
  const disabled = state !== 'ready';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={HEAR_AGAIN}
      accessibilityState={{ disabled }}
      disabled={disabled}
      style={[styles.cell, styles.again, state === 'introducing' && styles.off]}
      onPress={onPress}
    >
      <Icon name="play" size="sheetButton" color="text" />
      <Text style={styles.name}>{HEAR_AGAIN}</Text>
    </Pressable>
  );
}

export interface AnswerPadProps {
  readonly cells: readonly PadCellView[];
  readonly hearAgain: HearAgainState;
  readonly onDegree: (degree: Degree) => void;
  readonly onHearAgain: () => void;
}

export function AnswerPad({
  cells,
  hearAgain,
  onDegree,
  onHearAgain,
}: AnswerPadProps) {
  const styles = useStyles();
  const items: readonly PadItem[] = [
    ...cells.map((view): PadItem => ({ kind: 'degree', view })),
    AGAIN_ITEM,
  ];
  const renderItem = useCallback(
    (item: PadItem) =>
      item.kind === 'again' ? (
        <HearAgainKey state={hearAgain} onPress={onHearAgain} />
      ) : (
        <DegreeKey view={item.view} onDegree={onDegree} />
      ),
    [hearAgain, onHearAgain, onDegree],
  );
  return (
    <View style={styles.pad}>
      <PaddedRows
        items={items}
        columns={earTrainerPad.columns}
        gap={earTrainerPad.gap}
        keyOf={padKey}
        renderItem={renderItem}
      />
    </View>
  );
}
