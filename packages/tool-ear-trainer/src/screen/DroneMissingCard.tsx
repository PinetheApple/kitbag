import {
  Button,
  Card,
  createThemedStyles,
  space,
  textRoles,
  textStyle,
} from '@kitbag/core-design';
import { Text, View } from 'react-native';

import {
  DRONE_MISSING_BODY,
  DRONE_MISSING_TITLE,
  INSTALL_DRONE,
} from './earText.ts';

const useStyles = createThemedStyles((theme) => ({
  body: { gap: space.chipGap, alignItems: 'flex-start' },
  title: { ...textStyle(textRoles.rowTitle), color: theme.color.text },
  reason: { ...textStyle(textRoles.rowSubtitle), color: theme.color.text2 },
}));

export interface DroneMissingCardProps {
  readonly onInstall: (() => void) | undefined;
}

export function DroneMissingCard({ onInstall }: DroneMissingCardProps) {
  const styles = useStyles();
  return (
    <Card emphasis="warning" statusIcon="warning" statusLabel="Warning">
      <View style={styles.body}>
        <Text style={styles.title}>{DRONE_MISSING_TITLE}</Text>
        <Text style={styles.reason}>{DRONE_MISSING_BODY}</Text>
        {onInstall === undefined ? null : (
          <Button
            label={INSTALL_DRONE}
            icon="saveInto"
            size="small"
            onPress={onInstall}
          />
        )}
      </View>
    </Card>
  );
}
