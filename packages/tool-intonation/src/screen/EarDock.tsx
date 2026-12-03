import {
  Button,
  ButtonRow,
  createThemedStyles,
  DockHint,
  space,
} from '@kitbag/core-design';
import type { DroneAbsence } from '@kitbag/core-plugin-api';
import { useMemo } from 'react';
import { View } from 'react-native';

import { NO_DRONE_HINTS, START_HINT } from './earText.ts';
import type { DrillPhase } from './useEarDrill.ts';

export interface EarDockProps {
  readonly phase: DrillPhase;
  readonly canStart: boolean;
  readonly droneAbsence: DroneAbsence;
  readonly bottomInset: number;
  readonly onStart: () => void;
  readonly onStop: () => void;
  readonly onCheck: () => void;
  readonly onNext: () => void;
}

const useStyles = createThemedStyles((theme) => ({
  dock: {
    gap: space.chipGap,
    paddingTop: space.sectionGap,
    paddingBottom: space.screenInset,
    backgroundColor: theme.color.bg,
  },
}));

export function EarDock({
  phase,
  canStart,
  droneAbsence,
  bottomInset,
  onStart,
  onStop,
  onCheck,
  onNext,
}: EarDockProps) {
  const styles = useStyles();
  const inset = useMemo(
    () => ({ paddingBottom: space.screenInset + bottomInset }),
    [bottomInset],
  );
  if (phase === 'idle') {
    return (
      <View style={[styles.dock, inset]}>
        <Button
          size="sheet"
          label="Start"
          icon="play"
          disabled={!canStart}
          onPress={onStart}
        />
        <DockHint>
          {canStart ? START_HINT : NO_DRONE_HINTS[droneAbsence]}
        </DockHint>
      </View>
    );
  }
  const listening = phase === 'listening';
  return (
    <View style={[styles.dock, inset]}>
      <ButtonRow>
        <Button
          fill
          size="sheet"
          label="Stop"
          icon="stop"
          variant="ghost"
          onPress={onStop}
        />
        <Button
          fill
          size="sheet"
          label={listening ? 'Check' : 'Next'}
          icon={listening ? 'check' : 'forward'}
          onPress={listening ? onCheck : onNext}
        />
      </ButtonRow>
    </View>
  );
}
