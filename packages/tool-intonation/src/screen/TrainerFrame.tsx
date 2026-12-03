import {
  AppBar,
  barChipRoom,
  BarIconButton,
  Chip,
  CHIP_HEIGHT,
  createThemedStyles,
  screenBar,
  space,
  unshared,
  type ScreenInsets,
} from '@kitbag/core-design';
import type { DroneAbsence } from '@kitbag/core-plugin-api';
import { useMemo, type ReactNode } from 'react';
import { ScrollView, View } from 'react-native';

import type { TrainerDrone } from '../drone.ts';
import type { IntonationMode, IntonationTarget } from '../logic.ts';
import { DroneCard } from './DroneCard.tsx';
import { MODE_NAMES } from './earText.ts';
import { ModeSheet } from './ModeSheet.tsx';
import { TargetRow } from './TargetRow.tsx';
import type { TrainerSheets } from './useTrainerSheets.ts';

export type { ScreenInsets };

const DEFAULT_DRONE_ABSENCE: DroneAbsence = 'notInstalled';

const CHIP_GAPS = {
  top: unshared(barChipRoom(CHIP_HEIGHT)),
  bottom: barChipRoom(CHIP_HEIGHT) + space.sectionGap,
};

const useStyles = createThemedStyles((theme) => ({
  screen: {
    flex: 1,
    backgroundColor: theme.color.bg,
    paddingHorizontal: space.screenInset,
  },
  trailing: {
    flexDirection: 'row',
    alignItems: 'center',
    marginRight: screenBar.chipEnd,
  },
  body: { flex: 1 },
  bodyContent: { flexGrow: 1, gap: space.sectionGap },
}));

export interface TrainerScreenProps {
  readonly insets: ScreenInsets;
  readonly onBack?: () => void;
  readonly onSelectMode?: (mode: IntonationMode) => void;
  readonly onOpenHistory?: () => void;
  readonly droneAbsence?: DroneAbsence;
  readonly onDroneAction?: () => void;
}

export function droneAbsenceOf(screen: TrainerScreenProps): DroneAbsence {
  return screen.droneAbsence ?? DEFAULT_DRONE_ABSENCE;
}

export interface TrainerFrameProps {
  readonly mode: IntonationMode;
  readonly screen: TrainerScreenProps;
  readonly drone: TrainerDrone;
  readonly sheets: TrainerSheets;
  readonly target: IntonationTarget;
  readonly targetDetail: string;
  readonly dock: ReactNode;
  readonly overlays: ReactNode;
  readonly children: ReactNode;
}

export function TrainerFrame({
  mode,
  screen,
  drone,
  sheets,
  target,
  targetDetail,
  dock,
  overlays,
  children,
}: TrainerFrameProps) {
  const styles = useStyles();
  const { insets, onBack, onOpenHistory, onDroneAction } = screen;
  const frame = useMemo(() => ({ paddingTop: insets.top }), [insets.top]);
  const modeName = MODE_NAMES[mode];
  const DroneSheet = drone.Sheet;
  return (
    <View style={[styles.screen, frame]}>
      <AppBar
        title="Intonation trainer"
        onBack={onBack}
        trailing={
          <View style={styles.trailing}>
            <Chip
              label={modeName}
              accessibilityLabel={`Mode: ${modeName}. Change mode`}
              neighbourGapDp={CHIP_GAPS}
              onPress={sheets.openMode}
            />
            {onOpenHistory === undefined ? null : (
              <BarIconButton
                icon="practice"
                label="History"
                onPress={onOpenHistory}
              />
            )}
          </View>
        }
      />
      <ScrollView
        style={styles.body}
        contentContainerStyle={styles.bodyContent}
      >
        <DroneCard
          drone={drone}
          absence={droneAbsenceOf(screen)}
          onOpen={sheets.openDrone}
          onAction={onDroneAction}
        />
        <TargetRow
          rootMidi={target.rootMidi}
          intervalIndex={target.intervalIndex}
          detail={targetDetail}
          onPress={sheets.openExercise}
        />
        {children}
      </ScrollView>
      {dock}
      <ModeSheet
        visible={sheets.sheet === 'mode'}
        selected={mode}
        bottomInset={insets.bottom}
        onSelect={sheets.selectMode}
        onDismiss={sheets.closeSheet}
      />
      {overlays}
      {sheets.sheet === 'drone' && DroneSheet !== undefined ? (
        <DroneSheet onClose={sheets.closeSheet} />
      ) : null}
    </View>
  );
}
