import {
  Button,
  ButtonRow,
  createThemedStyles,
  space,
  textRoles,
  textStyle,
} from '@kitbag/core-design';
import { useMemo } from 'react';
import { Text, View } from 'react-native';

import type { Phase } from '../logic/session.ts';

export interface QuizDockProps {
  readonly phase: Phase;
  readonly hint: string;
  readonly bottomInset: number;
  readonly onStart: () => void;
  readonly onEnd: () => void;
  readonly onNext: () => void;
}

const useStyles = createThemedStyles((theme) => ({
  dock: {
    gap: space.chipGap,
    paddingTop: space.sectionGap,
    backgroundColor: theme.color.bg,
  },
  hint: {
    ...textStyle(textRoles.sheetHint),
    color: theme.color.text2,
    textAlign: 'center',
  },
}));

function DockBody({ phase, hint, onStart, onEnd, onNext }: QuizDockProps) {
  const styles = useStyles();
  if (phase === 'idle' || phase === 'done') {
    return (
      <>
        <Button
          fill
          label="Start"
          icon="play"
          variant="primary"
          onPress={onStart}
        />
        <Text style={styles.hint}>{hint}</Text>
      </>
    );
  }
  if (phase === 'wrong') {
    return (
      <ButtonRow>
        <Button fill label="End" icon="stop" variant="ghost" onPress={onEnd} />
        <Button
          fill
          label="Next"
          icon="forward"
          variant="primary"
          onPress={onNext}
        />
      </ButtonRow>
    );
  }
  return <Button fill label="End session" icon="stop" onPress={onEnd} />;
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
