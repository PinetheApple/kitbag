import { Button, ButtonRow } from '@kitbag/core-design';
import { useCallback } from 'react';

import { NUDGE_CENTS } from './stripMath.ts';

export interface FineTuneProps {
  readonly enabled: boolean;
  readonly onNudge: (cents: number) => void;
}

export function FineTune({ enabled, onNudge }: FineTuneProps) {
  const flatter = useCallback(() => {
    onNudge(-NUDGE_CENTS);
  }, [onNudge]);
  const sharper = useCallback(() => {
    onNudge(NUDGE_CENTS);
  }, [onNudge]);
  return (
    <ButtonRow stacked={false}>
      <Button
        fill
        label="Flatter"
        accessibilityLabel="Flatter, 1 cent"
        icon="decrease"
        variant="tonal"
        disabled={!enabled}
        onPress={flatter}
      />
      <Button
        fill
        label="Sharper"
        accessibilityLabel="Sharper, 1 cent"
        icon="increase"
        variant="tonal"
        disabled={!enabled}
        onPress={sharper}
      />
    </ButtonRow>
  );
}
