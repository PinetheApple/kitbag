import {
  A4_REFERENCE,
  a4HzText,
  a4RowLabel,
  createThemedStyles,
  DockHint,
  EditGroup,
  EditRow,
  EditValue,
  SegmentedControl,
  space,
  StepControl,
  type SegmentOption,
} from '@kitbag/core-design';
import { useCallback, useMemo } from 'react';
import { View } from 'react-native';

import { octaveOf, pitchClassOf } from '../logic/pitch.ts';
import { fineTuneText } from '../logic/text.ts';
import { DRONE_VOICINGS, type DroneVoicing } from '../logic/voicings.ts';
import { holdLine, ROW_LABEL } from './droneCopy.ts';
import { useDrone } from './DroneContext.tsx';
import { RootKeys } from './RootKeys.tsx';
import { VolumeRow } from './VolumeRow.tsx';

const STEPPER_GAPS = { top: 0, bottom: 0 };
const VOICING_OPTIONS: readonly SegmentOption<DroneVoicing>[] =
  DRONE_VOICINGS.map(({ key, label }) => ({ value: key, label }));

const useStyles = createThemedStyles(() => ({
  controls: { gap: space.sectionGap },
}));

export interface DroneControlsProps {
  readonly onOpenA4: () => void;
}

export function DroneControls({ onOpenA4 }: DroneControlsProps) {
  const styles = useStyles();
  const { drone, host } = useDrone();
  const { actions } = drone;
  const note = drone.store((s) => s.note);
  const voicing = drone.store((s) => s.voicing);
  const instrument = host.tone.instrument.use();
  const fineCents = drone.store((s) => s.fineCents);
  const a4Hz = host.a4.useHz();
  const instrumentOptions = useMemo(
    () =>
      host.tone.constants.instruments.map(({ id, name }) => ({
        value: String(id),
        label: name,
      })),
    [host.tone.constants.instruments],
  );
  const selectInstrument = useCallback(
    (id: string) => {
      host.tone.instrument.set(Number(id));
      host.tone.instrument.audition(drone.store.getState().note);
    },
    [host.tone.instrument, drone.store],
  );
  return (
    <View style={styles.controls}>
      <RootKeys pitchClass={pitchClassOf(note)} onSelect={actions.setRoot} />
      <SegmentedControl
        fill
        size="tab"
        accessibilityLabel={ROW_LABEL.voicing}
        options={VOICING_OPTIONS}
        selected={voicing}
        onSelect={actions.setVoicing}
      />
      <SegmentedControl
        fill
        size="tab"
        accessibilityLabel={ROW_LABEL.instrument}
        options={instrumentOptions}
        selected={String(instrument.id)}
        onSelect={selectInstrument}
      />
      {instrument.fadesToHold ? (
        <DockHint>{holdLine(instrument.name)}</DockHint>
      ) : null}
      <EditGroup>
        <EditRow label={ROW_LABEL.octave} singleLine>
          <StepControl
            variant="inlineTall"
            label={ROW_LABEL.octave}
            value={String(octaveOf(note))}
            neighbourGapDp={STEPPER_GAPS}
            onStep={actions.stepOctave}
          />
        </EditRow>
        <EditRow label={ROW_LABEL.fineTune} singleLine>
          <StepControl
            variant="inlineTall"
            label={ROW_LABEL.fineTune}
            value={fineTuneText(fineCents)}
            repeatOnHold
            neighbourGapDp={STEPPER_GAPS}
            onStep={actions.stepFineCents}
          />
        </EditRow>
        <EditRow
          label={A4_REFERENCE}
          singleLine
          accessibilityLabel={a4RowLabel(a4Hz)}
          onPress={onOpenA4}
        >
          <EditValue>{a4HzText(a4Hz)}</EditValue>
        </EditRow>
        <VolumeRow />
      </EditGroup>
    </View>
  );
}
