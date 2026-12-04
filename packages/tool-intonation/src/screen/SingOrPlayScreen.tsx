import { createThemedStyles } from '@kitbag/core-design';
import type { DroneAbsence } from '@kitbag/core-plugin-api';
import { useCallback, useState } from 'react';
import { View } from 'react-native';

import type { EarSettings, HoldSettings } from '../context.ts';
import type { IntonationMode, IntonationTarget } from '../logic.ts';
import { BandLadder } from './BandLadder.tsx';
import {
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
import {
  LevelUpCard,
  MicCard,
  NoSoundCard,
  SpeakerCard,
} from './SingCards.tsx';
import {
  holdDetail,
  HOLD_START_HINT,
  MIC_DENIED_HINT,
  MIC_FAILED_CAPTION,
} from './singText.ts';
import {
  droneAbsenceOf,
  TrainerFrame,
  type TrainerScreenProps,
} from './TrainerFrame.tsx';
import { useHoldDrill, type HoldState } from './useHoldDrill.ts';
import { useAgain } from './useAgain.ts';
import { useTrainerHistory } from './useTrainerHistory.ts';
import { useTrainerSheets } from './useTrainerSheets.ts';
import { useTrainerTarget } from './useTrainerTarget.ts';

const MODE: IntonationMode = 'singOrPlay';

export type SingOrPlayScreenProps = TrainerScreenProps;

const useStyles = createThemedStyles(() => ({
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

export function SingOrPlayScreen(props: SingOrPlayScreenProps) {
  const { insets, onSelectMode, onOpenHistory } = props;
  const droneAbsence = droneAbsenceOf(props);
  const styles = useStyles();
  const { host, store, drone, ear, target } = useTrainerTarget();
  const { onRecord, bestRatio } = useTrainerHistory(MODE, target);
  const hold = store((s) => s.hold);
  const [speakerSeen, setSpeakerSeen] = useState(false);
  const onSpeaker = host.outputRoute.useOnSpeaker();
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
  const sheets = useTrainerSheets(MODE, onSelectMode, !listening);
  const showsStart = !listening && !state.stopped;
  const band = showsStart ? ear.startBand : state.band;
  const note = noteAbove(target.rootMidi, target.intervalIndex);
  const { intervals } = host.tone.constants;
  const centsFromEqual = intervals[target.intervalIndex]?.centsFromEqual ?? 0;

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
  const again = useAgain(drill.closeSummary, drill.start);

  return (
    <TrainerFrame
      mode={MODE}
      screen={props}
      drone={drone}
      sheets={sheets}
      target={target}
      targetDetail={holdDetail(centsFromEqual, hold.holdSeconds)}
      dock={
        <HoldDock
          listening={listening}
          canStart={drone.installed && state.issue !== 'micDenied'}
          hint={dockHint(state, droneAbsence, drone.installed)}
          bottomInset={insets.bottom}
          onStart={drill.start}
          onStop={drill.stop}
        />
      }
      overlays={
        <>
          <HoldExerciseSheet
            visible={sheets.sheet === 'exercise'}
            rootMidi={target.rootMidi}
            intervals={intervals}
            target={ear}
            hold={hold}
            bottomInset={insets.bottom}
            onTarget={changeTarget}
            onHold={changeHold}
            onDismiss={sheets.closeSheet}
          />
          <HoldSummarySheet
            summary={state.summary}
            target={targetTitle(target.rootMidi, target.intervalIndex)}
            bestRatio={bestRatio}
            bottomInset={insets.bottom}
            onAgain={again}
            onOpenHistory={onOpenHistory}
            onDismiss={drill.closeSummary}
          />
        </>
      }
    >
      {state.issue === 'micDenied' ? (
        <MicCard onAllow={drill.start} onTuneByEar={tuneByEar} />
      ) : null}
      {listening && drill.heardNothing ? <NoSoundCard /> : null}
      {listening && onSpeaker && !speakerSeen ? (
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
    </TrainerFrame>
  );
}
