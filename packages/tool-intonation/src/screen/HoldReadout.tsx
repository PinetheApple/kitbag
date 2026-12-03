import {
  createThemedStyles,
  LiveText,
  space,
  TuneDirectionIcon,
} from '@kitbag/core-design';
import { View } from 'react-native';

import { EarReadout } from './EarReadout.tsx';
import { zoneLabel, type PitchZone } from './singText.ts';
import type { HoldLive } from './holdLive.ts';

const useStyles = createThemedStyles(() => ({
  readout: { alignItems: 'center', gap: space.rowGap },
  captionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.chipGap,
  },
  caption: { textTransform: 'uppercase' },
}));

export interface HoldReadoutProps {
  readonly listening: boolean;
  readonly note: string;
  readonly idleCaption: string;
  readonly zone: PitchZone;
  readonly live: HoldLive;
}

export function HoldReadout({
  listening,
  note,
  idleCaption,
  zone,
  live,
}: HoldReadoutProps) {
  const styles = useStyles();
  if (!listening)
    return <EarReadout value={note} caption={idleCaption} tone="muted" />;
  const heard = zone !== 'silent';
  return (
    <View
      accessible
      accessibilityRole="text"
      accessibilityLiveRegion="polite"
      accessibilityLabel={zoneLabel(note, zone)}
      style={styles.readout}
    >
      <LiveText
        text={live.value}
        role="tunerNote"
        color={heard ? 'text' : 'text3'}
      />
      <View style={styles.captionRow}>
        <LiveText
          text={live.caption}
          role="tunerCaption"
          color={heard ? 'text2' : 'text3'}
          style={styles.caption}
        />
        <TuneDirectionIcon direction={live.direction} size="action" />
      </View>
    </View>
  );
}
