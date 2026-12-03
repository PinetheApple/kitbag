import {
  createThemedStyles,
  intonationStatTile,
  intonationText,
  radii,
  size,
  space,
  textRoles,
  textStyle,
} from '@kitbag/core-design';
import { Text, View } from 'react-native';

import type { EarSession } from '../logic.ts';

const useStyles = createThemedStyles((theme) => ({
  row: { flexDirection: 'row', gap: space.controlGap },
  tile: {
    flex: 1,
    backgroundColor: theme.color.surface1,
    borderWidth: size.stroke,
    borderColor: theme.color.line,
    borderRadius: radii.tile,
    paddingVertical: intonationStatTile.padV,
    paddingHorizontal: intonationStatTile.padH,
  },
  number: { ...textStyle(intonationText.statNumber), color: theme.color.text },
  label: { ...textStyle(textRoles.rowSubtitle), color: theme.color.text2 },
}));

interface TileProps {
  readonly value: number;
  readonly label: string;
  readonly aside?: string;
}

function Tile({ value, label, aside }: TileProps) {
  const styles = useStyles();
  const spoken = [String(value), label, aside].filter(Boolean).join(', ');
  return (
    <View accessible accessibilityLabel={spoken} style={styles.tile}>
      <Text style={styles.number}>{value}</Text>
      <Text style={styles.label}>{label}</Text>
      {aside === undefined ? null : <Text style={styles.label}>{aside}</Text>}
    </View>
  );
}

export function StatTiles({ session }: { readonly session: EarSession }) {
  const styles = useStyles();
  return (
    <View style={styles.row}>
      <Tile value={session.score} label="Score" />
      <Tile
        value={session.streak}
        label="Streak"
        aside={`best ${String(session.bestStreak)}`}
      />
      <Tile value={session.answered} label="Answered" />
    </View>
  );
}
