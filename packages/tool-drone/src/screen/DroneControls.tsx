import {
  A4_REFERENCE,
  a4HzText,
  a4RowLabel,
  createThemedStyles,
  EditGroup,
  EditRow,
  EditValue,
  SegmentedControl,
  space,
  StepControl,
  type SegmentOption,
  type StepDelta,
} from '@kitbag/core-design';
import { useCallback, useMemo } from 'react';
import { View } from 'react-native';

import { octaveOf, pitchClassOf } from '../logic/pitch.ts';
import { fineTuneText } from '../logic/text.ts';
import { DRONE_VOICINGS, type DroneVoicing } from '../logic/voicings.ts';
import { ROW_LABEL } from './droneCopy.ts';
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
  const timbre = drone.store((s) => s.timbre);
  const fineCents = drone.store((s) => s.fineCents);
  const a4Hz = host.a4.useHz();
  const timbreOptions = useMemo(
    () =>
      host.tone.constants.timbres.map(({ id, name }) => ({
        value: String(id),
        label: name,
      })),
    [host.tone.constants.timbres],
  );
  const selectTimbre = useCallback(
    (id: string) => {
      actions.setTimbre(Number(id));
    },
    [actions],
  );
  const stepOctave = useCallback(
    (delta: StepDelta) => {
      actions.stepOctave(delta);
    },
    [actions],
  );
  const stepFineCents = useCallback(
    (delta: StepDelta) => {
      actions.stepFineCents(delta);
    },
    [actions],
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
        accessibilityLabel={ROW_LABEL.timbre}
        options={timbreOptions}
        selected={String(timbre)}
        onSelect={selectTimbre}
      />
      <EditGroup>
        <EditRow label={ROW_LABEL.octave} singleLine>
          <StepControl
            variant="inlineLarge"
            label={ROW_LABEL.octave}
            value={String(octaveOf(note))}
            neighbourGapDp={STEPPER_GAPS}
            onStep={stepOctave}
          />
        </EditRow>
        <EditRow label={ROW_LABEL.fineTune} singleLine>
          <StepControl
            variant="inlineLarge"
            label={ROW_LABEL.fineTune}
            value={fineTuneText(fineCents)}
            repeatOnHold
            neighbourGapDp={STEPPER_GAPS}
            onStep={stepFineCents}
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
