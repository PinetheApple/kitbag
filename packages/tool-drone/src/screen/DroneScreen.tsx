import {
  A4Sheet,
  AppBar,
  createThemedStyles,
  PrimaryPlayButton,
  size,
  space,
  textRoles,
  textStyle,
} from '@kitbag/core-design';
import { useCallback, useMemo, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';

import {
  A4_HINT_DETAIL,
  DRONE_TITLE,
  OFF_HINT,
  ON_HINT,
  PLAY_LABEL,
  STOP_LABEL,
} from './droneCopy.ts';
import { useDrone } from './DroneContext.tsx';
import { DroneControls } from './DroneControls.tsx';
import { DroneReadout } from './DroneReadout.tsx';

const useStyles = createThemedStyles((theme) => ({
  screen: { flex: 1, backgroundColor: theme.color.bg },
  bar: { paddingHorizontal: space.screenInset },
  body: { flex: 1 },
  bodyContent: {
    paddingHorizontal: space.screenInset,
    paddingBottom: space.screenInset,
    gap: space.sectionGap,
  },
  dock: {
    alignItems: 'center',
    gap: space.controlGap,
    paddingTop: space.sectionGap,
    paddingHorizontal: space.screenInset,
    backgroundColor: theme.color.bg,
    borderTopWidth: size.stroke,
    borderColor: theme.color.line,
  },
  hint: {
    ...textStyle(textRoles.sheetHint),
    color: theme.color.text2,
    textAlign: 'center',
  },
}));

export interface DroneInsets {
  readonly top: number;
  readonly bottom: number;
}

export interface DroneScreenProps {
  readonly insets: DroneInsets;
  readonly onBack?: () => void;
}

export function DroneScreen({ insets, onBack }: DroneScreenProps) {
  const styles = useStyles();
  const { drone, host } = useDrone();
  const on = drone.power((s) => s.on);
  const a4Hz = host.a4.useHz();
  const [a4Open, setA4Open] = useState(false);
  const openA4 = useCallback(() => {
    setA4Open(true);
  }, []);
  const closeA4 = useCallback(() => {
    setA4Open(false);
  }, []);
  const top = useMemo(() => ({ paddingTop: insets.top }), [insets.top]);
  const dockBottom = useMemo(
    () => ({ paddingBottom: space.screenInset + insets.bottom }),
    [insets.bottom],
  );
  return (
    <View style={[styles.screen, top]}>
      <View style={styles.bar}>
        <AppBar title={DRONE_TITLE} onBack={onBack} />
      </View>
      <ScrollView
        style={styles.body}
        contentContainerStyle={styles.bodyContent}
      >
        <DroneReadout />
        <DroneControls onOpenA4={openA4} />
      </ScrollView>
      <View style={[styles.dock, dockBottom]}>
        <PrimaryPlayButton
          size="large"
          glyph={on ? 'stop' : 'play'}
          accessibilityLabel={on ? STOP_LABEL : PLAY_LABEL}
          onPress={drone.actions.toggle}
        />
        <Text style={styles.hint}>{on ? ON_HINT : OFF_HINT}</Text>
      </View>
      <A4Sheet
        visible={a4Open}
        hz={a4Hz}
        range={host.a4.range}
        bottomInset={insets.bottom}
        hintDetail={A4_HINT_DETAIL}
        onChange={drone.actions.setA4}
        onDismiss={closeA4}
      />
    </View>
  );
}
