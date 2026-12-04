import {
  Card,
  createThemedStyles,
  Icon,
  space,
  textRoles,
  textStyle,
} from '@kitbag/core-design';
import type { ToolDataUsage } from '@kitbag/core-state';
import { Text, View } from 'react-native';

import { keptBody, needsInstallingTitle } from './toolPageText.ts';

const useStyles = createThemedStyles((theme) => ({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.chipGap },
  text: {
    ...textStyle(textRoles.fieldLabel),
    color: theme.color.text,
    flexShrink: 1,
  },
  title: textStyle(textRoles.bannerEmphasis),
}));

export function KeptCard({
  name,
  data,
}: {
  readonly name: string;
  readonly data: ToolDataUsage;
}) {
  const styles = useStyles();
  const title = needsInstallingTitle(name);
  const body = keptBody(name, data.items);
  return (
    <Card emphasis="active" activeLabel={`${title} ${body}`}>
      <View style={styles.row}>
        <Icon name="info" size="control" color="text" />
        <Text style={styles.text}>
          <Text style={styles.title}>{title}</Text>
          {` ${body}`}
        </Text>
      </View>
    </Card>
  );
}
