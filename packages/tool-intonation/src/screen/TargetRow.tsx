import { ListRow } from '@kitbag/core-design';

import { targetTitle } from './earText.ts';

export interface TargetRowProps {
  readonly rootMidi: number;
  readonly intervalIndex: number;
  readonly detail: string;
  readonly onPress: () => void;
}

export function TargetRow({
  rootMidi,
  intervalIndex,
  detail,
  onPress,
}: TargetRowProps) {
  return (
    <ListRow
      icon="polyrhythm"
      title={targetTitle(rootMidi, intervalIndex)}
      subtitle={detail}
      onPress={onPress}
    />
  );
}
