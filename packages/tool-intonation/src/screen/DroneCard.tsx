import {
  BarIconButton,
  Card,
  createThemedStyles,
  radii,
  RowIcon,
  RowText,
  size,
  space,
  textRoles,
  textStyle,
} from '@kitbag/core-design';
import { Pressable, Text, View } from 'react-native';

import type { TrainerDrone } from '../drone.ts';
import { noteName } from './earText.ts';

const SEP = ' · ';
const MISSING_TITLE = 'Drone is not installed';
const REASON =
  'The trainer plays its root through Drone, so it can’t start without it.';
const OPEN_LABEL = 'Drone settings';

const useStyles = createThemedStyles((theme) => ({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.rowGap,
    padding: space.cardPadding,
    borderRadius: radii.card,
    borderWidth: size.stroke,
    borderColor: theme.color.line,
    backgroundColor: theme.color.surface1,
  },
  playing: {
    borderColor: theme.color.accentDim,
    backgroundColor: theme.activeCardFill,
  },
  open: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.rowGap,
  },
  body: { gap: space.chipGap, alignItems: 'flex-start' },
  title: { ...textStyle(textRoles.rowTitle), color: theme.color.text },
  reason: { ...textStyle(textRoles.rowSubtitle), color: theme.color.text2 },
}));

export interface DroneCardProps {
  readonly drone: TrainerDrone;
  readonly onOpen: () => void;
}

export function DroneCard({ drone, onOpen }: DroneCardProps) {
  const styles = useStyles();
  if (!drone.installed) {
    return (
      <Card emphasis="warning" statusIcon="warning" statusLabel="Warning">
        <View style={styles.body}>
          <Text style={styles.title}>{MISSING_TITLE}</Text>
          <Text style={styles.reason}>{REASON}</Text>
        </View>
      </Card>
    );
  }
  const title = `Drone${SEP}${noteName(drone.rootMidi)}`;
  const state = drone.on ? 'playing' : 'off';
  const subtitle = [drone.summary, state].filter(Boolean).join(SEP);
  return (
    <View style={[styles.row, drone.on && styles.playing]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${title}, ${subtitle}. ${OPEN_LABEL}`}
        disabled={drone.Sheet === undefined}
        style={styles.open}
        onPress={onOpen}
      >
        <RowIcon icon="sound" />
        <RowText title={title} subtitle={subtitle} />
      </Pressable>
      <BarIconButton
        icon={drone.on ? 'stop' : 'play'}
        label={drone.on ? 'Stop drone' : 'Play drone'}
        color="accent"
        onPress={drone.on ? drone.stop : drone.play}
      />
    </View>
  );
}
