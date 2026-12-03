import { ListRow } from '@kitbag/core-design';

import { targetDetail, targetTitle } from './earText.ts';

export interface TargetRowProps {
  readonly rootMidi: number;
  readonly intervalIndex: number;
  readonly centsFromEqual: number;
  readonly inARow: number;
  readonly onPress: () => void;
}

export function TargetRow({
  rootMidi,
  intervalIndex,
  centsFromEqual,
  inARow,
  onPress,
}: TargetRowProps) {
  return (
    <ListRow
      icon="polyrhythm"
      title={targetTitle(rootMidi, intervalIndex)}
      subtitle={targetDetail(inARow, centsFromEqual)}
      onPress={onPress}
    />
  );
}
