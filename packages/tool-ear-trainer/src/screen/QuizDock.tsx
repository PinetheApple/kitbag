import {
  Button,
  ButtonRow,
  createThemedStyles,
  DockHint,
  size,
  space,
} from '@kitbag/core-design';
import { useMemo } from 'react';
import { View } from 'react-native';

import type { Phase } from '../logic/session.ts';
import { SKIP_INTRO } from './earText.ts';

export interface QuizDockProps {
  readonly phase: Phase;
  readonly introducing: boolean;
  readonly hint: string;
  readonly bottomInset: number;
  readonly onStart: () => void;
  readonly onEnd: () => void;
  readonly onNext: () => void;
  readonly onSkipIntro: () => void;
}

const useStyles = createThemedStyles((theme) => ({
  dock: {
    gap: space.controlGap,
    paddingTop: space.sectionGap,
    paddingHorizontal: space.screenInset,
    backgroundColor: theme.color.bg,
    borderTopWidth: size.stroke,
    borderColor: theme.color.line,
  },
}));

function DockBody({
  phase,
  introducing,
  hint,
  onStart,
  onEnd,
  onNext,
  onSkipIntro,
}: QuizDockProps) {
  if (introducing) {
    return <Button size="sheet" label={SKIP_INTRO} onPress={onSkipIntro} />;
  }
  if (phase === 'idle' || phase === 'done') {
    return (
      <>
        <Button size="sheet" label="Start" icon="play" onPress={onStart} />
        <DockHint>{hint}</DockHint>
      </>
    );
  }
  if (phase === 'wrong') {
    return (
      <ButtonRow>
        <Button
          fill
          size="sheet"
          label="End"
          icon="stop"
          variant="ghost"
          onPress={onEnd}
        />
        <Button
          fill
          size="sheet"
          label="Next"
          icon="forward"
          onPress={onNext}
        />
      </ButtonRow>
    );
  }
  return (
    <Button size="sheet" label="End session" icon="stop" onPress={onEnd} />
  );
}

export function QuizDock(props: QuizDockProps) {
  const styles = useStyles();
  const { bottomInset } = props;
  const inset = useMemo(
    () => ({ paddingBottom: space.screenInset + bottomInset }),
    [bottomInset],
  );
  return (
    <View style={[styles.dock, inset]}>
      <DockBody {...props} />
    </View>
  );
}
