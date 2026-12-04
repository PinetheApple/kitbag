import {
  Button,
  createThemedStyles,
  DockHint,
  DONE_LABEL,
  earTrainerKeys,
  instrumentIdOf,
  instrumentOptions,
  SectionHeader,
  SegmentedControl,
  Sheet,
  space,
  type SegmentedControlProps,
  type SegmentOption,
} from '@kitbag/core-design';
import {
  DEGREES,
  KEY_TONICS,
  MODES,
  type Degree,
  type KeyTonic,
  type Mode,
} from '@kitbag/core-theory';
import type { ToneInstrument } from '@kitbag/core-plugin-api';
import { useCallback, useMemo } from 'react';
import { View } from 'react-native';

import { introAvailable, introFor } from '../logic/intro.ts';
import {
  INTROS,
  LABEL_STYLES,
  QUESTION_KINDS,
  REFERENCES,
  SESSION_LENGTHS,
  toggleDegree,
  type EarSettings,
  type Intro,
  type LabelStyle,
  type QuestionKind,
  type Reference,
} from '../logic/settings.ts';
import {
  INSTRUMENT_HINT,
  INSTRUMENT_LABEL,
  introHint,
  lengthLabel,
  SESSION_INTRO_LABEL,
} from './earText.ts';
import { ChoiceGrid, type Choice } from './ChoiceGrid.tsx';
import { keyAt, tonicPitchClass } from './pitch.ts';

const MODE_NAMES: Readonly<Record<Mode, string>> = {
  major: 'Major',
  minor: 'Minor',
};
const REFERENCE_NAMES: Readonly<Record<Reference, string>> = {
  drone: 'Drone',
  cadence: 'Cadence',
};
const KIND_NAMES: Readonly<Record<QuestionKind, string>> = {
  notes: 'Notes',
  chords: 'Chords',
};
const INTRO_NAMES: Readonly<Record<Intro, string>> = {
  root: 'Root',
  degrees: 'Degrees',
  cadence: 'Cadence',
};
const LABEL_NAMES: Readonly<Record<LabelStyle, string>> = {
  numbers: 'Numbers',
  solfege: 'Solfege',
};

const MODE_OPTIONS: readonly SegmentOption<Mode>[] = MODES.map((mode) => ({
  value: mode,
  label: MODE_NAMES[mode],
}));
const KIND_OPTIONS: readonly SegmentOption<QuestionKind>[] = QUESTION_KINDS.map(
  (kind) => ({ value: kind, label: KIND_NAMES[kind] }),
);
const LABEL_OPTIONS: readonly SegmentOption<LabelStyle>[] = LABEL_STYLES.map(
  (labels) => ({ value: labels, label: LABEL_NAMES[labels] }),
);
const LENGTH_OPTIONS: readonly SegmentOption<string>[] = SESSION_LENGTHS.map(
  (length) => ({ value: String(length), label: lengthLabel(length) }),
);

const SHEET_ROW = {
  fill: true,
  size: 'tab',
} as const satisfies Partial<SegmentedControlProps<string>>;

function referenceOptions(
  droneInstalled: boolean,
): readonly SegmentOption<Reference>[] {
  return REFERENCES.map((reference) => ({
    value: reference,
    label: REFERENCE_NAMES[reference],
    disabled: reference === 'drone' && !droneInstalled,
  }));
}

function introOptions(reference: Reference): readonly SegmentOption<Intro>[] {
  return INTROS.map((intro) => ({
    value: intro,
    label: INTRO_NAMES[intro],
    accessibilityLabel: `${SESSION_INTRO_LABEL} ${INTRO_NAMES[intro]}`,
    disabled: !introAvailable(intro, reference),
  }));
}

function degreeOf(value: string): Degree | undefined {
  return DEGREES.find((degree) => String(degree) === value);
}

const useStyles = createThemedStyles(() => ({
  body: { gap: space.sectionGap },
}));

export interface ExerciseSheetProps {
  readonly visible: boolean;
  readonly settings: EarSettings;
  readonly droneInstalled: boolean;
  readonly reference: Reference;
  readonly instruments: readonly ToneInstrument[];
  readonly instrument: ToneInstrument;
  readonly bottomInset: number;
  readonly onChange: (settings: EarSettings) => void;
  readonly onPickInstrument: (id: number) => void;
  readonly onDismiss: () => void;
}

export function ExerciseSheet({
  visible,
  settings,
  droneInstalled,
  reference,
  instruments,
  instrument,
  bottomInset,
  onChange,
  onPickInstrument,
  onDismiss,
}: ExerciseSheetProps) {
  const styles = useStyles();
  const { key } = settings;
  const keyChoices = useMemo<readonly Choice[]>(() => {
    const tonics: readonly KeyTonic[] = KEY_TONICS[key.mode];
    return tonics.map((tonic, pitchClass) => ({
      value: String(pitchClass),
      label: tonic,
      accessibilityLabel: `Key ${tonic}`,
      on: tonic === key.tonic,
    }));
  }, [key]);
  const degreeChoices = useMemo<readonly Choice[]>(
    () =>
      DEGREES.map((degree) => ({
        value: String(degree),
        label: String(degree),
        accessibilityLabel: `Degree ${String(degree)}`,
        on: settings.degrees.includes(degree),
      })),
    [settings.degrees],
  );
  const instrumentChoices = useMemo(
    () => instrumentOptions(instruments),
    [instruments],
  );
  const references = useMemo(
    () => referenceOptions(droneInstalled),
    [droneInstalled],
  );
  const intros = useMemo(() => introOptions(reference), [reference]);

  const pickKey = useCallback(
    (value: string) => {
      const picked = keyAt(key.mode, Number(value));
      if (picked !== undefined) onChange({ ...settings, key: picked });
    },
    [onChange, settings, key.mode],
  );
  const pickMode = useCallback(
    (mode: Mode) => {
      const picked = keyAt(mode, tonicPitchClass(key));
      if (picked !== undefined) onChange({ ...settings, key: picked });
    },
    [onChange, settings, key],
  );
  const pickReference = useCallback(
    (reference: Reference) => {
      onChange({ ...settings, reference });
    },
    [onChange, settings],
  );
  const pickKind = useCallback(
    (kind: QuestionKind) => {
      onChange({ ...settings, kind });
    },
    [onChange, settings],
  );
  const toggle = useCallback(
    (value: string) => {
      const degree = degreeOf(value);
      if (degree === undefined) return;
      onChange({
        ...settings,
        degrees: toggleDegree(settings.degrees, degree),
      });
    },
    [onChange, settings],
  );
  const pickLabels = useCallback(
    (labels: LabelStyle) => {
      onChange({ ...settings, labels });
    },
    [onChange, settings],
  );
  const pickLength = useCallback(
    (value: string) => {
      const length = SESSION_LENGTHS.find((l) => String(l) === value);
      if (length !== undefined) onChange({ ...settings, length });
    },
    [onChange, settings],
  );

  const pickIntro = useCallback(
    (intro: Intro) => {
      onChange({ ...settings, intro });
    },
    [onChange, settings],
  );

  const pickInstrument = useCallback(
    (value: string) => {
      onPickInstrument(instrumentIdOf(value));
    },
    [onPickInstrument],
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
        <SectionHeader label="Key" />
        <ChoiceGrid
          choices={keyChoices}
          columns={earTrainerKeys.keyColumns}
          role="radio"
          accessibilityLabel="Key"
          onPress={pickKey}
        />
        <SegmentedControl
          {...SHEET_ROW}
          options={MODE_OPTIONS}
          selected={key.mode}
          accessibilityLabel="Mode"
          onSelect={pickMode}
        />
        <SectionHeader label="Reference" />
        <SegmentedControl
          {...SHEET_ROW}
          options={references}
          selected={settings.reference}
          accessibilityLabel="Reference"
          onSelect={pickReference}
        />
        <SectionHeader label="Questions" />
        <SegmentedControl
          {...SHEET_ROW}
          options={KIND_OPTIONS}
          selected={settings.kind}
          accessibilityLabel="Questions"
          onSelect={pickKind}
        />
        <SectionHeader label="Degrees in play" />
        <ChoiceGrid
          choices={degreeChoices}
          columns={earTrainerKeys.degreeColumns}
          role="checkbox"
          accessibilityLabel="Degrees in play"
          onPress={toggle}
        />
        <SectionHeader label="Labels" />
        <SegmentedControl
          {...SHEET_ROW}
          options={LABEL_OPTIONS}
          selected={settings.labels}
          accessibilityLabel="Labels"
          onSelect={pickLabels}
        />
        <SectionHeader label="Session" />
        <SegmentedControl
          {...SHEET_ROW}
          options={LENGTH_OPTIONS}
          selected={String(settings.length)}
          accessibilityLabel="Session"
          onSelect={pickLength}
        />
        <SectionHeader label={INSTRUMENT_LABEL} />
        <SegmentedControl
          {...SHEET_ROW}
          options={instrumentChoices}
          selected={String(instrument.id)}
          accessibilityLabel={INSTRUMENT_LABEL}
          onSelect={pickInstrument}
        />
        <DockHint>{INSTRUMENT_HINT}</DockHint>
        <SectionHeader label={SESSION_INTRO_LABEL} />
        <SegmentedControl
          {...SHEET_ROW}
          options={intros}
          selected={introFor(settings.intro, reference)}
          accessibilityLabel={SESSION_INTRO_LABEL}
          onSelect={pickIntro}
        />
        <DockHint>{introHint(settings, reference)}</DockHint>
        <Button label={DONE_LABEL} variant="primary" onPress={onDismiss} />
      </View>
    </Sheet>
  );
}
