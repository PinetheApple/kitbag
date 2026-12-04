import type { ToneInstrument } from '@kitbag/core-plugin-api';

import type { SegmentOption } from './components/SegmentedControl.tsx';

export function instrumentOptions(
  instruments: readonly ToneInstrument[],
): readonly SegmentOption<string>[] {
  return instruments.map(({ id, name }) => ({
    value: String(id),
    label: name,
  }));
}

export function instrumentIdOf(value: string): number {
  return Number(value);
}
