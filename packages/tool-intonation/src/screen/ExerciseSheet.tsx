import {
  Button,
  createThemedStyles,
  PickerGrid,
  SectionHeader,
  SegmentedControl,
  Sheet,
  space,
  type PickerOption,
  type SegmentOption,
} from '@kitbag/core-design';
import { useCallback, useMemo } from 'react';
import { View } from 'react-native';

import type { EarSettings } from '../context.ts';
import {
  ANSWER_LIMITS,
  BAND_LADDER_CENTS,
  type AnswerLimit,
  type BandCents,
} from '../logic.ts';
import {
  bandLabel,
  INTERVAL_COUNT,
  intervalName,
  limitLabel,
  noteAbove,
} from './earText.ts';

const OPEN: AnswerLimit = 'open';
const LIMITS: readonly AnswerLimit[] = [OPEN, ...ANSWER_LIMITS];
const TARGET_COLUMNS = 4;

const BAND_OPTIONS: readonly SegmentOption<string>[] = BAND_LADDER_CENTS.map(
  (band) => ({ value: String(band), label: bandLabel(band) }),
);
const LIMIT_OPTIONS: readonly SegmentOption<string>[] = LIMITS.map((limit) => ({
  value: String(limit),
  label: limitLabel(limit),
}));

function bandOf(value: string): BandCents | undefined {
  return BAND_LADDER_CENTS.find((band) => String(band) === value);
}

function limitOf(value: string): AnswerLimit | undefined {
  return LIMITS.find((limit) => String(limit) === value);
}

const useStyles = createThemedStyles(() => ({
  body: { gap: space.sectionGap },
}));

export interface ExerciseSheetProps {
  readonly visible: boolean;
  readonly rootMidi: number;
  readonly settings: EarSettings;
  readonly bottomInset: number;
  readonly onChange: (settings: EarSettings) => void;
  readonly onDismiss: () => void;
}

export function ExerciseSheet({
  visible,
  rootMidi,
  settings,
  bottomInset,
  onChange,
  onDismiss,
}: ExerciseSheetProps) {
  const styles = useStyles();
  const targets = useMemo<readonly PickerOption<string>[]>(
    () =>
      Array.from({ length: INTERVAL_COUNT }, (_, index) => {
        const name = intervalName(index);
        const note = noteAbove(rootMidi, index);
        return {
          value: String(index),
          label: `${name}\n${note}`,
          accessibilityLabel: `${name}, ${note}`,
        };
      }),
    [rootMidi],
  );
  const pickTarget = useCallback(
    (value: string) => {
      onChange({ ...settings, intervalIndex: Number(value) });
    },
    [onChange, settings],
  );
  const pickBand = useCallback(
    (value: string) => {
      const startBand = bandOf(value);
      if (startBand !== undefined) onChange({ ...settings, startBand });
    },
    [onChange, settings],
  );
  const pickLimit = useCallback(
    (value: string) => {
      const limit = limitOf(value);
      if (limit !== undefined) onChange({ ...settings, limit });
    },
    [onChange, settings],
  );
  return (
    <Sheet
      visible={visible}
      title="Exercise"
      dismissLabel="Close exercise"
      bottomInset={bottomInset}
      onDismiss={onDismiss}
    >
      <View style={styles.body}>
        <SectionHeader label="Target" />
        <PickerGrid
          options={targets}
          selected={String(settings.intervalIndex)}
          columns={TARGET_COLUMNS}
          accessibilityLabel="Target"
          onSelect={pickTarget}
        />
        <SectionHeader label="Start band" />
        <SegmentedControl
          options={BAND_OPTIONS}
          selected={String(settings.startBand)}
          accessibilityLabel="Start band"
          onSelect={pickBand}
        />
        <SectionHeader label="Session" />
        <SegmentedControl
          options={LIMIT_OPTIONS}
          selected={String(settings.limit)}
          accessibilityLabel="Session"
          onSelect={pickLimit}
        />
        <Button label="Done" onPress={onDismiss} />
      </View>
    </Sheet>
  );
}
