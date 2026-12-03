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
} from '@kitbag/core-design';
import { useCallback, useMemo, useState } from 'react';
import { ScrollView, View } from 'react-native';

import {
  useIntonation,
  type EarSettings,
  type HoldSettings,
} from '../context.ts';
import type { DroneAbsence } from '../drone.ts';
import {
  addSession,
  bestRatioForTarget,
  type HoldSessionRecord,
  type IntonationMode,
  type IntonationTarget,
} from '../logic.ts';
import { BandLadder } from './BandLadder.tsx';
import { DroneCard } from './DroneCard.tsx';
import {
  MODE_NAMES,
  NO_DRONE_HINTS,
  noteAbove,
  STOPPED_CAPTION,
  targetCaption,
  targetTitle,
} from './earText.ts';
import { HoldDock } from './HoldDock.tsx';
import { HoldExerciseSheet } from './HoldExerciseSheet.tsx';
import { HoldProgress } from './HoldProgress.tsx';
import { HoldReadout } from './HoldReadout.tsx';
import { HoldStrip } from './HoldStrip.tsx';
import { HoldSummarySheet } from './HoldSummarySheet.tsx';
import { ModeSheet } from './ModeSheet.tsx';
import { LevelUpCard, MicCard, SpeakerCard } from './SingCards.tsx';
import {
  holdDetail,
  HOLD_START_HINT,
  MIC_DENIED_HINT,
  MIC_FAILED_CAPTION,
} from './singText.ts';
import { TargetRow } from './TargetRow.tsx';
import type { TuneByEarScreenProps } from './TuneByEarScreen.tsx';
import { useHoldDrill, type HoldState } from './useHoldDrill.ts';

const MODE: IntonationMode = 'singOrPlay';
const CHIP_GAPS = {
  top: unshared(barChipRoom(CHIP_HEIGHT)),
  bottom: barChipRoom(CHIP_HEIGHT) + space.sectionGap,
};

type OpenSheet = 'none' | 'mode' | 'exercise' | 'drone';

export type SingOrPlayScreenProps = TuneByEarScreenProps;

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
  spacer: { flex: 1 },
}));

function idleCaption(state: HoldState, target: IntonationTarget): string {
  if (state.issue === 'micFailed') return MIC_FAILED_CAPTION;
  if (state.stopped) return STOPPED_CAPTION;
  return targetCaption(target.rootMidi, target.intervalIndex);
}

function dockHint(
  state: HoldState,
  droneAbsence: DroneAbsence,
  installed: boolean,
): string {
  if (!installed) return NO_DRONE_HINTS[droneAbsence];
  return state.issue === 'micDenied' ? MIC_DENIED_HINT : HOLD_START_HINT;
}

export function SingOrPlayScreen({
  insets,
  onBack,
  onSelectMode,
  onOpenHistory,
  droneAbsence = 'notInstalled',
  onDroneAction,
}: SingOrPlayScreenProps) {
  const styles = useStyles();
  const { host, store, useDrone } = useIntonation();
  const drone = useDrone();
  const ear = store((s) => s.ear);
  const hold = store((s) => s.hold);
  const history = store((s) => s.history);
  const [sheet, setSheet] = useState<OpenSheet>('none');
  const [speakerSeen, setSpeakerSeen] = useState(false);
  const target = useMemo<IntonationTarget>(
    () => ({ rootMidi: drone.rootMidi, intervalIndex: ear.intervalIndex }),
    [drone.rootMidi, ear.intervalIndex],
  );
  const onRecord = useCallback(
    (record: HoldSessionRecord) => {
      store.setState((s) => ({ history: addSession(s.history, record) }));
    },
    [store],
  );
  const drill = useHoldDrill({
    tone: host.tone,
    tuner: host.tuner,
    haptics: host.haptics,
    drone,
    startBand: ear.startBand,
    settings: hold,
    target,
    onRecord,
  });
  const { state, live } = drill;
  const listening = state.phase === 'listening';
  const showsStart = !listening && !state.stopped;
  const band = showsStart ? ear.startBand : state.band;
  const note = noteAbove(target.rootMidi, target.intervalIndex);
  const { intervals } = host.tone.constants;
  const centsFromEqual = intervals[target.intervalIndex]?.centsFromEqual ?? 0;
  const bestRatio = useMemo(
    () => bestRatioForTarget(history, MODE, target),
    [history, target],
  );

  const closeSheet = useCallback(() => {
    setSheet('none');
  }, []);
  const openMode = useCallback(() => {
    setSheet('mode');
  }, []);
  const openDrone = useCallback(() => {
    setSheet('drone');
  }, []);
  const openExercise = useCallback(() => {
    if (!listening) setSheet('exercise');
  }, [listening]);
  const selectMode = useCallback(
    (mode: IntonationMode) => {
      setSheet('none');
      if (mode !== MODE) onSelectMode?.(mode);
    },
    [onSelectMode],
  );
  const tuneByEar = useCallback(() => {
    onSelectMode?.('tuneByEar');
  }, [onSelectMode]);
  const dismissSpeaker = useCallback(() => {
    setSpeakerSeen(true);
  }, []);
  const changeTarget = useCallback(
    (next: EarSettings) => {
      store.setState({ ear: next });
    },
    [store],
  );
  const changeHold = useCallback(
    (next: HoldSettings) => {
      store.setState({ hold: next });
    },
    [store],
  );
  const { closeSummary, start } = drill;
  const again = useCallback(() => {
    closeSummary();
    start();
  }, [closeSummary, start]);

  const frame = useMemo(() => ({ paddingTop: insets.top }), [insets.top]);
  const modeName = MODE_NAMES[MODE];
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
              onPress={openMode}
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
          absence={droneAbsence}
          onOpen={openDrone}
          onAction={onDroneAction}
        />
        <TargetRow
          rootMidi={target.rootMidi}
          intervalIndex={target.intervalIndex}
          detail={holdDetail(centsFromEqual, hold.holdSeconds)}
          onPress={openExercise}
        />
        {state.issue === 'micDenied' ? (
          <MicCard onAllow={start} onTuneByEar={tuneByEar} />
        ) : null}
        {listening && !speakerSeen ? (
          <SpeakerCard onDismiss={dismissSpeaker} />
        ) : null}
        {listening && state.levelUp !== null ? (
          <LevelUpCard
            from={state.levelUp.from}
            to={state.levelUp.to}
            holdSeconds={hold.holdSeconds}
          />
        ) : null}
        <View style={styles.spacer} />
        <BandLadder current={band} />
        <HoldReadout
          listening={listening}
          note={note}
          idleCaption={idleCaption(state, target)}
          zone={state.zone}
          live={live}
        />
        <HoldStrip
          band={band}
          previousBand={listening ? (state.levelUp?.from ?? null) : null}
          live={live}
        />
        <HoldProgress
          listening={listening}
          holdSeconds={hold.holdSeconds}
          inBandSeconds={state.inBandSeconds}
          sessionSeconds={state.sessionSeconds}
          live={live}
        />
      </ScrollView>
      <HoldDock
        listening={listening}
        canStart={drone.installed && state.issue !== 'micDenied'}
        hint={dockHint(state, droneAbsence, drone.installed)}
        bottomInset={insets.bottom}
        onStart={start}
        onStop={drill.stop}
      />
      <ModeSheet
        visible={sheet === 'mode'}
        selected={MODE}
        bottomInset={insets.bottom}
        onSelect={selectMode}
        onDismiss={closeSheet}
      />
      <HoldExerciseSheet
        visible={sheet === 'exercise'}
        rootMidi={target.rootMidi}
        intervals={intervals}
        target={ear}
        hold={hold}
        bottomInset={insets.bottom}
        onTarget={changeTarget}
        onHold={changeHold}
        onDismiss={closeSheet}
      />
      <HoldSummarySheet
        summary={state.summary}
        target={targetTitle(target.rootMidi, target.intervalIndex)}
        bestRatio={bestRatio}
        bottomInset={insets.bottom}
        onAgain={again}
        onOpenHistory={onOpenHistory}
        onDismiss={closeSummary}
      />
      {sheet === 'drone' && DroneSheet !== undefined ? (
        <DroneSheet onClose={closeSheet} />
      ) : null}
    </View>
  );
}
