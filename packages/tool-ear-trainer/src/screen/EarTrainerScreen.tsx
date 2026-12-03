import {
  AppBar,
  Button,
  createThemedStyles,
  ListRow,
  space,
  type AppBarAction,
  type ScreenInsets,
} from '@kitbag/core-design';
import type { DroneAbsence } from '@kitbag/core-plugin-api';
import { useCallback, useMemo, useState } from 'react';
import { ScrollView, View } from 'react-native';

import { useEarTrainer } from '../context.ts';
import { addSession, type EarSessionRecord } from '../logic/history.ts';
import type { EarSettings } from '../logic/settings.ts';
import { AnswerPad } from './AnswerPad.tsx';
import { DroneMissingCard } from './DroneMissingCard.tsx';
import {
  exerciseSubtitle,
  exerciseTitle,
  PLAY_INTRO_AGAIN,
  startHint,
  TITLE,
} from './earText.ts';
import { ExerciseSheet } from './ExerciseSheet.tsx';
import { hasLadder } from '../logic/intro.ts';
import { IntroLadder } from './IntroLadder.tsx';
import { isLive } from './phase.ts';
import { rootName, rootNear } from './pitch.ts';
import { QuizDock } from './QuizDock.tsx';
import { QuizReadout } from './QuizReadout.tsx';
import { hearAgainState, padViews, readoutOf } from './quizView.ts';
import { StatLine } from './StatLine.tsx';
import { SummarySheet } from './SummarySheet.tsx';
import { referenceOf, useEarQuiz } from './useEarQuiz.ts';

const useStyles = createThemedStyles((theme) => ({
  screen: { flex: 1, backgroundColor: theme.color.bg },
  bar: { paddingHorizontal: space.screenInset },
  body: { flex: 1 },
  bodyContent: {
    flexGrow: 1,
    gap: space.sectionGap,
    paddingHorizontal: space.screenInset,
    paddingBottom: space.screenInset,
  },
  spacer: { flex: 1 },
  centred: { alignItems: 'center' },
}));

export interface EarTrainerScreenProps {
  readonly insets: ScreenInsets;
  readonly onBack?: () => void;
  readonly onOpenHistory?: () => void;
  readonly droneAbsence?: DroneAbsence;
  readonly onDroneAction?: () => void;
}

export function EarTrainerScreen({
  insets,
  onBack,
  onOpenHistory,
  droneAbsence = 'notInstalled',
  onDroneAction,
}: EarTrainerScreenProps) {
  const styles = useStyles();
  const { host, store, useDrone } = useEarTrainer();
  const drone = useDrone();
  const settings = store((s) => s.settings);
  const history = store((s) => s.history);
  const [sheetOpen, setSheetOpen] = useState(false);
  const instrument = host.tone.instrument.use();

  const onRecord = useCallback(
    (record: EarSessionRecord) => {
      store.setState((s) => ({ history: addSession(s.history, record) }));
    },
    [store],
  );
  const quiz = useEarQuiz({
    tone: host.tone,
    haptics: host.haptics,
    drone,
    settings,
    history,
    onRecord,
  });
  const { state } = quiz;
  const { session, introRun } = state;
  const live = isLive(session);
  const introducing = introRun !== null;
  const canReplayIntro = session.phase === 'asking' && !introducing;
  const shown = session.phase === 'idle' ? settings : session.settings;
  const idleReference = referenceOf(settings, drone);
  const reference = session.phase === 'idle' ? idleReference : state.reference;
  const onDegree = session.phase === 'asking' ? quiz.answer : quiz.audition;

  const openSheet = useCallback(() => {
    if (!live && state.result === null) setSheetOpen(true);
  }, [live, state.result]);
  const closeSheet = useCallback(() => {
    setSheetOpen(false);
  }, []);
  const pickInstrument = useCallback(
    (id: number) => {
      host.tone.instrument.set(id);
      host.tone.instrument.audition(rootNear(settings.key, drone.rootMidi));
    },
    [host.tone.instrument, settings.key, drone.rootMidi],
  );
  const changeSettings = useCallback(
    (next: EarSettings) => {
      store.setState({ settings: next });
    },
    [store],
  );

  const actions = useMemo<readonly AppBarAction[]>(
    () =>
      onOpenHistory === undefined
        ? []
        : [{ icon: 'practice', label: 'History', onPress: onOpenHistory }],
    [onOpenHistory],
  );
  const frame = useMemo(() => ({ paddingTop: insets.top }), [insets.top]);
  const title = exerciseTitle(shown);
  const subtitle = exerciseSubtitle(reference, shown, {
    droneNote: rootName(shown.key, rootNear(shown.key, drone.rootMidi)),
    droneOn: drone.on,
    instrument: instrument.name,
    introducing,
  });
  const showMissing = !drone.installed && settings.reference === 'drone';

  return (
    <View style={[styles.screen, frame]}>
      <View style={styles.bar}>
        <AppBar title={TITLE} onBack={onBack} actions={actions} />
      </View>
      <ScrollView
        style={styles.body}
        contentContainerStyle={styles.bodyContent}
      >
        <ListRow
          icon="earTrainer"
          title={title}
          subtitle={subtitle}
          active={reference === 'drone' && drone.on}
          accessibilityLabel={`Exercise: ${title}. Change exercise`}
          onPress={openSheet}
        />
        {showMissing ? (
          <DroneMissingCard absence={droneAbsence} onAction={onDroneAction} />
        ) : null}
        <View style={styles.spacer} />
        <QuizReadout readout={readoutOf(state, shown, idleReference)} />
        {introRun !== null && hasLadder(introRun.steps) ? (
          <IntroLadder steps={introRun.steps} at={introRun.at} />
        ) : null}
        {canReplayIntro ? (
          <View style={styles.centred}>
            <Button
              size="small"
              variant="ghost"
              icon="reset"
              iconSize="field"
              label={PLAY_INTRO_AGAIN}
              neighbourGapDp={space.sectionGap}
              onPress={quiz.replayIntro}
            />
          </View>
        ) : null}
        <View style={styles.spacer} />
        <StatLine tally={session.tally} />
        <AnswerPad
          cells={padViews(session, shown, introRun)}
          hearAgain={hearAgainState(session, introRun)}
          onDegree={onDegree}
          onHearAgain={quiz.hearAgain}
        />
      </ScrollView>
      <QuizDock
        phase={session.phase}
        introducing={introducing}
        hint={startHint(idleReference, settings.kind)}
        bottomInset={insets.bottom}
        onStart={quiz.start}
        onEnd={quiz.end}
        onNext={quiz.next}
        onSkipIntro={quiz.skipIntro}
      />
      <ExerciseSheet
        visible={sheetOpen}
        settings={settings}
        droneInstalled={drone.installed}
        reference={idleReference}
        instruments={host.tone.constants.instruments}
        instrument={instrument}
        bottomInset={insets.bottom}
        onChange={changeSettings}
        onPickInstrument={pickInstrument}
        onDismiss={closeSheet}
      />
      <SummarySheet
        result={state.result}
        bottomInset={insets.bottom}
        onAgain={quiz.again}
        onOpenHistory={onOpenHistory}
        onDismiss={quiz.closeResult}
      />
    </View>
  );
}
