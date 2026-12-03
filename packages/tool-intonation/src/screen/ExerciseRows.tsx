import {
  PickerGrid,
  SectionHeader,
  SegmentedControl,
  type PickerOption,
  type SegmentOption,
} from '@kitbag/core-design';
import { useCallback, useMemo } from 'react';

import { BAND_LADDER_CENTS, type BandCents } from '../logic.ts';
import {
  bandLabel,
  INTERVAL_COUNT,
  intervalName,
  noteAbove,
} from './earText.ts';

const TARGET_COLUMNS = 4;

const BAND_OPTIONS: readonly SegmentOption<string>[] = BAND_LADDER_CENTS.map(
  (band) => ({ value: String(band), label: bandLabel(band) }),
);

export interface TargetPickerProps {
  readonly rootMidi: number;
  readonly intervalIndex: number;
  readonly onSelect: (intervalIndex: number) => void;
}

export function TargetPicker({
  rootMidi,
  intervalIndex,
  onSelect,
}: TargetPickerProps) {
  const targets = useMemo<readonly PickerOption<string>[]>(
    () =>
      Array.from({ length: INTERVAL_COUNT }, (_, index) => {
        const name = intervalName(index);
        const note = noteAbove(rootMidi, index);
        return {
          value: String(index),
          label: `${name}\n${note}`,
          accessibilityLabel: `${name}, ${note}`,
        };
      }),
    [rootMidi],
  );
  const pick = useCallback(
    (value: string) => {
      onSelect(Number(value));
    },
    [onSelect],
  );
  return (
    <>
      <SectionHeader label="Target" />
      <PickerGrid
        options={targets}
        selected={String(intervalIndex)}
        columns={TARGET_COLUMNS}
        accessibilityLabel="Target"
        onSelect={pick}
      />
    </>
  );
}

export interface StartBandPickerProps {
  readonly band: BandCents;
  readonly onSelect: (band: BandCents) => void;
}

export function StartBandPicker({ band, onSelect }: StartBandPickerProps) {
  const pick = useCallback(
    (value: string) => {
      const chosen = BAND_LADDER_CENTS.find((step) => String(step) === value);
      if (chosen !== undefined) onSelect(chosen);
    },
    [onSelect],
  );
  return (
    <>
      <SectionHeader label="Start band" />
      <SegmentedControl
        options={BAND_OPTIONS}
        selected={String(band)}
        accessibilityLabel="Start band"
        onSelect={pick}
      />
    </>
  );
}
