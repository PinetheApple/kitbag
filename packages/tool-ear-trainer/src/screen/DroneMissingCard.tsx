import {
  Button,
  Card,
  createThemedStyles,
  space,
  textRoles,
  textStyle,
  type IconName,
} from '@kitbag/core-design';
import type { DroneAbsence } from '@kitbag/core-plugin-api';
import { Text, View } from 'react-native';

import { DRONE_ABSENT } from './earText.ts';

const ACTION_ICON: Readonly<Record<DroneAbsence, IconName>> = {
  switchedOff: 'settings',
  notInstalled: 'saveInto',
};

const useStyles = createThemedStyles((theme) => ({
  body: { gap: space.chipGap, alignItems: 'flex-start' },
  title: { ...textStyle(textRoles.rowTitle), color: theme.color.text },
  reason: { ...textStyle(textRoles.rowSubtitle), color: theme.color.text2 },
}));

export interface DroneMissingCardProps {
  readonly absence: DroneAbsence;
  readonly onAction: (() => void) | undefined;
}

export function DroneMissingCard({ absence, onAction }: DroneMissingCardProps) {
  const styles = useStyles();
  const copy = DRONE_ABSENT[absence];
  return (
    <Card emphasis="warning" statusIcon="warning" statusLabel="Warning">
      <View style={styles.body}>
        <Text style={styles.title}>{copy.title}</Text>
        <Text style={styles.reason}>{copy.body}</Text>
        {onAction === undefined ? null : (
          <Button
            label={copy.action}
            icon={ACTION_ICON[absence]}
            size="small"
            onPress={onAction}
          />
        )}
      </View>
    </Card>
  );
}
