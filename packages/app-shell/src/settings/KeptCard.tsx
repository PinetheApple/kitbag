import {
  Card,
  createThemedStyles,
  Icon,
  space,
  textRoles,
  textStyle,
} from '@kitbag/core-design';
import {
  keptSongCount,
  useLibrarySongs,
  type ToolDataUsage,
} from '@kitbag/core-state';
import { Text, View } from 'react-native';

import { playerKindOfTool } from '@/home/playerTools';

import {
  keptBody,
  keptSongsBody,
  needsInstallingTitle,
} from './toolPageText.ts';

const useStyles = createThemedStyles((theme) => ({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.chipGap },
  text: {
    ...textStyle(textRoles.fieldLabel),
    color: theme.color.text,
    flexShrink: 1,
  },
  title: textStyle(textRoles.bannerEmphasis),
}));

function useKeptBody(toolId: string, name: string, items: number): string {
  const library = useLibrarySongs();
  const kind = playerKindOfTool(toolId);
  const songs = kind === undefined ? 0 : keptSongCount(library, kind);
  return kind === undefined || songs === 0
    ? keptBody(name, items)
    : keptSongsBody(name, kind, songs);
}

export function KeptCard({
  toolId,
  name,
  data,
}: {
  readonly toolId: string;
  readonly name: string;
  readonly data: ToolDataUsage;
}) {
  const styles = useStyles();
  const title = needsInstallingTitle(name);
  const body = useKeptBody(toolId, name, data.items);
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
