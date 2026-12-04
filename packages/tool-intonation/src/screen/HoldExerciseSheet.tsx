import {
  DONE_LABEL,
  Button,
  createThemedStyles,
  SectionHeader,
  SegmentedControl,
  Sheet,
  space,
  textRoles,
  textStyle,
  type SegmentOption,
} from '@kitbag/core-design';
import type { ToneInterval } from '@kitbag/core-plugin-api';
import { useCallback, useMemo } from 'react';
import { Text, View } from 'react-native';

import type { EarSettings, HoldSettings } from '../context.ts';
import {
  HOLD_SECONDS_OPTIONS,
  SESSION_MINUTES_OPTIONS,
  type BandCents,
  type SessionMinutes,
} from '../logic.ts';
import { StartBandPicker, TargetPicker } from './ExerciseRows.tsx';
import { pureHint, secondsLabel, sessionLabel } from './singText.ts';

const OPEN: SessionMinutes = 'open';
const SESSIONS: readonly SessionMinutes[] = [OPEN, ...SESSION_MINUTES_OPTIONS];

const HOLD_OPTIONS: readonly SegmentOption<string>[] = HOLD_SECONDS_OPTIONS.map(
  (seconds) => ({ value: String(seconds), label: secondsLabel(seconds) }),
);
const SESSION_OPTIONS: readonly SegmentOption<string>[] = SESSIONS.map(
  (limit) => ({ value: String(limit), label: sessionLabel(limit) }),
);

const useStyles = createThemedStyles((theme) => ({
  body: { gap: space.sectionGap },
  hint: { ...textStyle(textRoles.sheetHint), color: theme.color.text2 },
}));

export interface HoldExerciseSheetProps {
  readonly visible: boolean;
  readonly rootMidi: number;
  readonly intervals: readonly ToneInterval[];
  readonly target: EarSettings;
  readonly hold: HoldSettings;
  readonly bottomInset: number;
  readonly onTarget: (target: EarSettings) => void;
  readonly onHold: (hold: HoldSettings) => void;
  readonly onDismiss: () => void;
}

export function HoldExerciseSheet({
  visible,
  rootMidi,
  intervals,
  target,
  hold,
  bottomInset,
  onTarget,
  onHold,
  onDismiss,
}: HoldExerciseSheetProps) {
  const styles = useStyles();
  const hint = useMemo(() => pureHint(intervals), [intervals]);
  const pickTarget = useCallback(
    (intervalIndex: number) => {
      onTarget({ ...target, intervalIndex });
    },
    [onTarget, target],
  );
  const pickBand = useCallback(
    (startBand: BandCents) => {
      onTarget({ ...target, startBand });
    },
    [onTarget, target],
  );
  const pickHold = useCallback(
    (value: string) => {
      const holdSeconds = HOLD_SECONDS_OPTIONS.find(
        (seconds) => String(seconds) === value,
      );
      if (holdSeconds !== undefined) onHold({ ...hold, holdSeconds });
    },
    [onHold, hold],
  );
  const pickSession = useCallback(
    (value: string) => {
      const limit = SESSIONS.find((option) => String(option) === value);
      if (limit !== undefined) onHold({ ...hold, limit });
    },
    [onHold, hold],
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
          intervalIndex={target.intervalIndex}
          onSelect={pickTarget}
        />
        <Text style={styles.hint}>{hint}</Text>
        <SectionHeader label="Hold per band" />
        <SegmentedControl
          options={HOLD_OPTIONS}
          selected={String(hold.holdSeconds)}
          accessibilityLabel="Hold per band"
          onSelect={pickHold}
        />
        <StartBandPicker band={target.startBand} onSelect={pickBand} />
        <SectionHeader label="Session" />
        <SegmentedControl
          options={SESSION_OPTIONS}
          selected={String(hold.limit)}
          accessibilityLabel="Session"
          onSelect={pickSession}
        />
        <Button label={DONE_LABEL} onPress={onDismiss} />
      </View>
    </Sheet>
  );
}
