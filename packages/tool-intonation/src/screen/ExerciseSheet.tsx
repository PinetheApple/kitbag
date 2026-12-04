import {
  Button,
  createThemedStyles,
  DONE_LABEL,
  SectionHeader,
  SegmentedControl,
  Sheet,
  space,
  type SegmentOption,
} from '@kitbag/core-design';
import { useCallback } from 'react';
import { View } from 'react-native';

import type { EarSettings } from '../context.ts';
import { ANSWER_LIMITS, type AnswerLimit, type BandCents } from '../logic.ts';
import { limitLabel } from './earText.ts';
import { StartBandPicker, TargetPicker } from './ExerciseRows.tsx';

const OPEN: AnswerLimit = 'open';
const LIMITS: readonly AnswerLimit[] = [OPEN, ...ANSWER_LIMITS];

const LIMIT_OPTIONS: readonly SegmentOption<string>[] = LIMITS.map((limit) => ({
  value: String(limit),
  label: limitLabel(limit),
}));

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
  const pickTarget = useCallback(
    (intervalIndex: number) => {
      onChange({ ...settings, intervalIndex });
    },
    [onChange, settings],
  );
  const pickBand = useCallback(
    (startBand: BandCents) => {
      onChange({ ...settings, startBand });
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
        <TargetPicker
          rootMidi={rootMidi}
          intervalIndex={settings.intervalIndex}
          onSelect={pickTarget}
        />
        <StartBandPicker band={settings.startBand} onSelect={pickBand} />
        <SectionHeader label="Session" />
        <SegmentedControl
          options={LIMIT_OPTIONS}
          selected={String(settings.limit)}
          accessibilityLabel="Session"
          onSelect={pickLimit}
        />
        <Button label={DONE_LABEL} onPress={onDismiss} />
      </View>
    </Sheet>
  );
}
