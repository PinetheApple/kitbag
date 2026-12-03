import {
  AppBar,
  barChipRoom,
  BarIconButton,
  Chip,
  CHIP_HEIGHT,
  createThemedStyles,
  screenBar,
  space,
  textRoles,
  textStyle,
  unshared,
  type IconName,
} from '@kitbag/core-design';
import type { DroneAbsence } from '@kitbag/core-plugin-api';
import { useCallback, useMemo, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';

import { useIntonation, type EarSettings } from '../context.ts';
import {
  addSession,
  bestRatioForTarget,
  IN_A_ROW_TO_TIGHTEN,
  type BandCents,
  type EarSessionRecord,
  type IntonationMode,
  type IntonationTarget,
} from '../logic.ts';
import { BandLadder } from './BandLadder.tsx';
import { DragStrip, type StripResult } from './DragStrip.tsx';
import { DroneCard } from './DroneCard.tsx';
import { EarDock } from './EarDock.tsx';
import { EarReadout, type ReadoutTone } from './EarReadout.tsx';
import { EarSummarySheet } from './EarSummarySheet.tsx';
import {
  LISTEN_CAPTION,
  MODE_NAMES,
  noteAbove,
  resultCaption,
  signedCents,
  STOPPED_CAPTION,
  targetCaption,
  tightenedHint,
  TONE_FAILED_CAPTION,
} from './earText.ts';
import { ExerciseSheet } from './ExerciseSheet.tsx';
import { FineTune } from './FineTune.tsx';
import { ModeSheet } from './ModeSheet.tsx';
import { StatTiles } from './StatTiles.tsx';
import { TargetRow } from './TargetRow.tsx';
import { useEarDrill, type DrillState } from './useEarDrill.ts';

const MODE: IntonationMode = 'tuneByEar';
const CHIP_GAPS = {
  top: unshared(barChipRoom(CHIP_HEIGHT)),
  bottom: barChipRoom(CHIP_HEIGHT) + space.sectionGap,
};

type OpenSheet = 'none' | 'mode' | 'exercise' | 'drone';

interface Readout {
  readonly value: string;
  readonly caption: string;
  readonly tone: ReadoutTone;
  readonly glyph?: IconName;
}

function resultGlyph(missCents: number, inBand: boolean): IconName {
  if (inBand) return 'check';
  return missCents > 0 ? 'arrowDown' : 'arrowUp';
}

function readoutOf(state: DrillState, target: IntonationTarget): Readout {
  const note = noteAbove(target.rootMidi, target.intervalIndex);
  const last = state.session.last;
  if (state.phase === 'result' && last !== null) {
    return {
      value: signedCents(last.missCents),
      caption: resultCaption(last),
      tone: last.inBand ? 'inBand' : 'outOfBand',
      glyph: resultGlyph(last.missCents, last.inBand),
    };
  }
  if (state.phase === 'listening')
    return { value: note, caption: LISTEN_CAPTION, tone: 'live' };
  return { value: note, caption: idleCaption(state, target), tone: 'muted' };
}

function idleCaption(state: DrillState, target: IntonationTarget): string {
  if (state.startFailed) return TONE_FAILED_CAPTION;
  if (state.session.answered > 0) return STOPPED_CAPTION;
  return targetCaption(target.rootMidi, target.intervalIndex);
}

function ladderBand(state: DrillState, startBand: BandCents): BandCents {
  return state.phase === 'idle' && state.session.answered === 0
    ? startBand
    : state.session.band;
}

function stripResultOf(state: DrillState): StripResult | null {
  const last = state.session.last;
  if (state.phase !== 'result' || last === null) return null;
  return {
    centreCents: -state.offsetCents,
    band: last.band,
    inBand: last.inBand,
  };
}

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
  hint: {
    ...textStyle(textRoles.sheetHint),
    color: theme.color.text2,
    textAlign: 'center',
  },
}));

export interface ScreenInsets {
  readonly top: number;
  readonly bottom: number;
}

export interface TuneByEarScreenProps {
  readonly insets: ScreenInsets;
  readonly onBack?: () => void;
  readonly onSelectMode?: (mode: IntonationMode) => void;
  readonly onOpenHistory?: () => void;
  readonly droneAbsence?: DroneAbsence;
  readonly onDroneAction?: () => void;
}

export function TuneByEarScreen({
  insets,
  onBack,
  onSelectMode,
  onOpenHistory,
  droneAbsence = 'notInstalled',
  onDroneAction,
}: TuneByEarScreenProps) {
  const styles = useStyles();
  const { host, store, useDrone } = useIntonation();
  const drone = useDrone();
  const settings = store((s) => s.ear);
  const history = store((s) => s.history);
  const [sheet, setSheet] = useState<OpenSheet>('none');
  const target = useMemo<IntonationTarget>(
    () => ({ rootMidi: drone.rootMidi, intervalIndex: settings.intervalIndex }),
    [drone.rootMidi, settings.intervalIndex],
  );
  const onRecord = useCallback(
    (record: EarSessionRecord) => {
      store.setState((s) => ({ history: addSession(s.history, record) }));
    },
    [store],
  );
  const drill = useEarDrill({
    tone: host.tone,
    haptics: host.haptics,
    drone,
    settings,
    target,
    onRecord,
  });
  const { state } = drill;
  const idle = state.phase === 'idle';
  const readout = readoutOf(state, target);
  const result = stripResultOf(state);
  const centsFromEqual =
    host.tone.constants.intervals[target.intervalIndex]?.centsFromEqual ?? 0;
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
    if (idle) setSheet('exercise');
  }, [idle]);
  const selectMode = useCallback(
    (mode: IntonationMode) => {
      setSheet('none');
      if (mode !== MODE) onSelectMode?.(mode);
    },
    [onSelectMode],
  );
  const changeSettings = useCallback(
    (ear: EarSettings) => {
      store.setState({ ear });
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
          centsFromEqual={centsFromEqual}
          inARow={IN_A_ROW_TO_TIGHTEN}
          onPress={openExercise}
        />
        <View style={styles.spacer} />
        <BandLadder current={ladderBand(state, settings.startBand)} />
        <EarReadout
          value={readout.value}
          caption={readout.caption}
          tone={readout.tone}
          glyph={readout.glyph}
        />
        <DragStrip
          grip={drill.grip}
          dragging={drill.dragging}
          stripWidth={drill.stripWidth}
          drag={drill.drag}
          listening={state.phase === 'listening'}
          result={result}
          onNudge={drill.nudge}
          onCheck={drill.check}
        />
        {result !== null && state.tightened ? (
          <Text style={styles.hint}>
            {tightenedHint(state.session.band, IN_A_ROW_TO_TIGHTEN)}
          </Text>
        ) : null}
        <FineTune enabled={state.phase === 'listening'} onNudge={drill.nudge} />
        <StatTiles session={state.session} />
      </ScrollView>
      <EarDock
        phase={state.phase}
        canStart={drone.installed}
        droneAbsence={droneAbsence}
        bottomInset={insets.bottom}
        onStart={drill.start}
        onStop={drill.stop}
        onCheck={drill.check}
        onNext={drill.next}
      />
      <ModeSheet
        visible={sheet === 'mode'}
        selected={MODE}
        bottomInset={insets.bottom}
        onSelect={selectMode}
        onDismiss={closeSheet}
      />
      <ExerciseSheet
        visible={sheet === 'exercise'}
        rootMidi={target.rootMidi}
        settings={settings}
        bottomInset={insets.bottom}
        onChange={changeSettings}
        onDismiss={closeSheet}
      />
      <EarSummarySheet
        summary={state.summary}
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
