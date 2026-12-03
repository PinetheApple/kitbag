import {
  Button,
  createThemedStyles,
  space,
  textRoles,
  textStyle,
} from '@kitbag/core-design';
import { useMemo } from 'react';
import { Text, View } from 'react-native';

export interface HoldDockProps {
  readonly listening: boolean;
  readonly canStart: boolean;
  readonly hint: string;
  readonly bottomInset: number;
  readonly onStart: () => void;
  readonly onStop: () => void;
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

export function HoldDock({
  listening,
  canStart,
  hint,
  bottomInset,
  onStart,
  onStop,
}: HoldDockProps) {
  const styles = useStyles();
  const inset = useMemo(
    () => ({ paddingBottom: space.screenInset + bottomInset }),
    [bottomInset],
  );
  return (
    <View style={[styles.dock, inset]}>
      {listening ? (
        <Button size="sheet" label="Stop" icon="stop" onPress={onStop} />
      ) : (
        <>
          <Button
            size="sheet"
            label="Start"
            icon="play"
            variant="primary"
            disabled={!canStart}
            onPress={onStart}
          />
          <Text style={styles.hint}>{hint}</Text>
        </>
      )}
    </View>
  );
}
