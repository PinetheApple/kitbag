import {
  BarIconButton,
  Button,
  Card,
  createThemedStyles,
  radii,
  RowIcon,
  RowText,
  size,
  space,
  textRoles,
  textStyle,
  type IconName,
} from '@kitbag/core-design';
import type { DroneAbsence } from '@kitbag/core-plugin-api';
import { Pressable, Text, View } from 'react-native';

import type { TrainerDrone } from '../drone.ts';
import { droneSubtitle, droneTitle } from './earText.ts';

interface AbsentCopy {
  readonly title: string;
  readonly action: string;
  readonly icon: IconName;
}

const ABSENT_COPY: Readonly<Record<DroneAbsence, AbsentCopy>> = {
  switchedOff: {
    title: 'Drone is off',
    action: 'Turn on Drone',
    icon: 'settings',
  },
  notInstalled: {
    title: 'Drone is not installed',
    action: 'Install Drone',
    icon: 'saveInto',
  },
};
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
  readonly absence: DroneAbsence;
  readonly onOpen: () => void;
  readonly onAction?: (() => void) | undefined;
}

export function DroneCard({
  drone,
  absence,
  onOpen,
  onAction,
}: DroneCardProps) {
  const styles = useStyles();
  if (!drone.installed) {
    const copy = ABSENT_COPY[absence];
    return (
      <Card emphasis="warning" statusIcon="warning" statusLabel="Warning">
        <View style={styles.body}>
          <Text style={styles.title}>{copy.title}</Text>
          <Text style={styles.reason}>{REASON}</Text>
          {onAction === undefined ? null : (
            <Button
              label={copy.action}
              icon={copy.icon}
              size="small"
              onPress={onAction}
            />
          )}
        </View>
      </Card>
    );
  }
  const title = droneTitle(drone.rootMidi);
  const subtitle = droneSubtitle(drone.voicing, drone.instrument, drone.on);
  const opens = drone.Sheet !== undefined;
  const spoken = `${title}, ${subtitle}`;
  return (
    <View style={[styles.row, drone.on && styles.playing]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={opens ? `${spoken}. ${OPEN_LABEL}` : spoken}
        disabled={!opens}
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
