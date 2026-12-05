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
  type PlayerKind,
  type ToolDataUsage,
} from '@kitbag/core-state';
import { Text, View } from 'react-native';

import { playerKindOfTool } from '@/home/playerTools';

import { keptCardBody, needsInstallingTitle } from './toolPageText.ts';

const useStyles = createThemedStyles((theme) => ({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.chipGap },
  text: {
    ...textStyle(textRoles.fieldLabel),
    color: theme.color.text,
    flexShrink: 1,
  },
  title: textStyle(textRoles.bannerEmphasis),
}));

function KeptCardView({
  name,
  body,
}: {
  readonly name: string;
  readonly body: string;
}) {
  const styles = useStyles();
  const title = needsInstallingTitle(name);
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

function KeptSongsCard({
  kind,
  name,
  items,
}: {
  readonly kind: PlayerKind;
  readonly name: string;
  readonly items: number;
}) {
  const library = useLibrarySongs();
  const count = keptSongCount(library, kind);
  return (
    <KeptCardView
      name={name}
      body={keptCardBody(name, items, { kind, count })}
    />
  );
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
  const kind = playerKindOfTool(toolId);
  if (kind === undefined)
    return (
      <KeptCardView name={name} body={keptCardBody(name, data.items, null)} />
    );
  return <KeptSongsCard kind={kind} name={name} items={data.items} />;
}
