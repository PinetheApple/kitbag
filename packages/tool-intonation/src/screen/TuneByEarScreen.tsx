import {
  createThemedStyles,
  textRoles,
  textStyle,
  type IconName,
} from '@kitbag/core-design';
import { useCallback } from 'react';
import { Text, View } from 'react-native';

import type { EarSettings } from '../context.ts';
import {
  IN_A_ROW_TO_TIGHTEN,
  type BandCents,
  type IntonationMode,
  type IntonationTarget,
} from '../logic.ts';
import { BandLadder } from './BandLadder.tsx';
import { DragStrip, type StripResult } from './DragStrip.tsx';
import { EarDock } from './EarDock.tsx';
import { EarReadout, type ReadoutTone } from './EarReadout.tsx';
import { EarSummarySheet } from './EarSummarySheet.tsx';
import {
  LISTEN_CAPTION,
  noteAbove,
  resultCaption,
  signedCents,
  STOPPED_CAPTION,
  targetCaption,
  targetDetail,
  tightenedHint,
  TONE_FAILED_CAPTION,
} from './earText.ts';
import { ExerciseSheet } from './ExerciseSheet.tsx';
import { FineTune } from './FineTune.tsx';
import { StatTiles } from './StatTiles.tsx';
import {
  droneAbsenceOf,
  TrainerFrame,
  type TrainerScreenProps,
} from './TrainerFrame.tsx';
import { useEarDrill, type DrillState } from './useEarDrill.ts';
import { useAgain } from './useAgain.ts';
import { useTrainerHistory } from './useTrainerHistory.ts';
import { useTrainerSheets } from './useTrainerSheets.ts';
import { useTrainerTarget } from './useTrainerTarget.ts';

const MODE: IntonationMode = 'tuneByEar';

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
  spacer: { flex: 1 },
  hint: {
    ...textStyle(textRoles.sheetHint),
    color: theme.color.text2,
    textAlign: 'center',
  },
}));

export type TuneByEarScreenProps = TrainerScreenProps;

export function TuneByEarScreen(props: TuneByEarScreenProps) {
  const { insets, onSelectMode, onOpenHistory } = props;
  const droneAbsence = droneAbsenceOf(props);
  const styles = useStyles();
  const { host, store, drone, ear, target } = useTrainerTarget();
  const { onRecord, bestRatio } = useTrainerHistory(MODE, target);
  const drill = useEarDrill({
    tone: host.tone,
    haptics: host.haptics,
    drone,
    settings: ear,
    target,
    onRecord,
  });
  const { state } = drill;
  const sheets = useTrainerSheets(MODE, onSelectMode, state.phase === 'idle');
  const readout = readoutOf(state, target);
  const result = stripResultOf(state);
  const centsFromEqual =
    host.tone.constants.intervals[target.intervalIndex]?.centsFromEqual ?? 0;
  const changeSettings = useCallback(
    (next: EarSettings) => {
      store.setState({ ear: next });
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
      targetDetail={targetDetail(IN_A_ROW_TO_TIGHTEN, centsFromEqual)}
      dock={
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
      }
      overlays={
        <>
          <ExerciseSheet
            visible={sheets.sheet === 'exercise'}
            rootMidi={target.rootMidi}
            settings={ear}
            bottomInset={insets.bottom}
            onChange={changeSettings}
            onDismiss={sheets.closeSheet}
          />
          <EarSummarySheet
            summary={state.summary}
            bestRatio={bestRatio}
            bottomInset={insets.bottom}
            onAgain={again}
            onOpenHistory={onOpenHistory}
            onDismiss={drill.closeSummary}
          />
        </>
      }
    >
      <View style={styles.spacer} />
      <BandLadder current={ladderBand(state, ear.startBand)} />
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
    </TrainerFrame>
  );
}
