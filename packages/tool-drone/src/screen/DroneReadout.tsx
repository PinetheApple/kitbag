import {
  createThemedStyles,
  space,
  textRoles,
  textStyle,
} from '@kitbag/core-design';
import { View, Text } from 'react-native';

import { noteName, rootHz } from '../logic/pitch.ts';
import { readoutCaption } from '../logic/text.ts';
import { useDrone } from './DroneContext.tsx';

const useStyles = createThemedStyles((theme) => ({
  readout: { alignItems: 'center', gap: space.rowGap },
  note: { ...textStyle(textRoles.tunerNote), color: theme.color.text },
  caption: { ...textStyle(textRoles.tunerCaption), color: theme.color.text2 },
}));

export function DroneReadout() {
  const styles = useStyles();
  const { drone, host } = useDrone();
  const note = drone.store((s) => s.note);
  const voicing = drone.store((s) => s.voicing);
  const fineCents = drone.store((s) => s.fineCents);
  const a4Hz = host.a4.useHz();
  const name = noteName(note);
  const caption = readoutCaption(voicing, rootHz(note, a4Hz, fineCents));
  return (
    <View
      accessible
      accessibilityRole="text"
      accessibilityLiveRegion="polite"
      accessibilityLabel={`${name}, ${caption}`}
      style={styles.readout}
    >
      <Text style={styles.note}>{name}</Text>
      <Text style={styles.caption}>{caption}</Text>
    </View>
  );
}
