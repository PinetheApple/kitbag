import { useCallback } from 'react';

import {
  A4_REFERENCE,
  a4HzText,
  a4RangeText,
  stepA4,
  type A4Range,
} from '../a4.ts';
import { space } from '../roles.ts';
import { FACT_SEPARATOR } from '../separator.ts';
import { SHEET_TOUCH_ROOM } from '../sheetRoom.ts';
import { unshared } from '../touchTarget.ts';
import { Button } from './Button.tsx';
import { Sheet } from './Sheet.tsx';
import { StepControl, type StepDelta } from './StepControl.tsx';

const STEPPER_GAPS = {
  top: unshared(SHEET_TOUCH_ROOM),
  left: unshared(SHEET_TOUCH_ROOM),
  bottom: space.sectionGap,
};
const RESET_GAPS = {
  top: space.sectionGap,
  bottom: unshared(space.sectionGap),
};

export interface A4SheetProps {
  readonly visible: boolean;
  readonly hz: number;
  readonly range: A4Range;
  readonly bottomInset: number;
  readonly hintDetail?: string;
  readonly onChange: (hz: number) => void;
  readonly onDismiss: () => void;
}

export function A4Sheet({
  visible,
  hz,
  range,
  bottomInset,
  hintDetail,
  onChange,
  onDismiss,
}: A4SheetProps) {
  const handleStep = useCallback(
    (delta: StepDelta) => {
      onChange(stepA4(hz, delta, range));
    },
    [hz, range, onChange],
  );

  const handleReset = useCallback(() => {
    onChange(range.default);
  }, [range.default, onChange]);

  const hint = [a4RangeText(range), hintDetail]
    .filter((part) => part !== undefined)
    .join(FACT_SEPARATOR);

  return (
    <Sheet
      visible={visible}
      title={A4_REFERENCE}
      hint={hint}
      dismissLabel="Close A4 reference"
      bottomInset={bottomInset}
      onDismiss={onDismiss}
    >
      <StepControl
        variant="inline"
        label={A4_REFERENCE}
        value={a4HzText(hz)}
        neighbourGapDp={STEPPER_GAPS}
        onStep={handleStep}
      />
      <Button
        label={`Reset to ${a4HzText(range.default)}`}
        variant="ghost"
        disabled={hz === range.default}
        neighbourGapDp={RESET_GAPS}
        onPress={handleReset}
      />
    </Sheet>
  );
}
