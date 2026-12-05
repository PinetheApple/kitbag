import {
  Badge,
  createThemedStyles,
  practiceHistory,
  practiceHistoryText,
  radius,
  textStyle,
} from '@kitbag/core-design';
import type {
  PracticeStretchRow,
  PracticeTimelineRow,
} from '@kitbag/core-plugin-api';
import type { TimelineEntry } from '@kitbag/core-state';
import { Text, View } from 'react-native';

import { TOOL_ID } from '@/home/registry';
import { useCompiledTools } from '@/tools/compiledToolsContext';

import { CLICK_ONLY } from './historyText.ts';
import { timelineRow } from './timelineText.ts';
import type { SetlistSize } from './useSessionDetail.ts';

const useStyles = createThemedStyles((theme) => ({
  row: {
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: practiceHistory.timelineGap,
    minHeight: practiceHistory.timelineRowMin,
    paddingBottom: practiceHistory.timelineRowBottom,
  },
  pauseRow: { minHeight: practiceHistory.pauseRowMin, paddingBottom: 0 },
  time: {
    ...textStyle(practiceHistoryText.time),
    width: practiceHistory.timeWidth,
    paddingTop: practiceHistory.timeTop,
    textAlign: 'right',
    color: theme.color.text3,
  },
  timeSlot: { width: practiceHistory.timeWidth },
  rail: { width: practiceHistory.railWidth, alignItems: 'center' },
  line: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    width: practiceHistory.railLine,
    backgroundColor: theme.color.surface3,
  },
  dashed: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    borderLeftWidth: practiceHistory.pauseRailLine,
    borderStyle: 'dashed',
    borderColor: theme.color.decor,
  },
  dot: {
    marginTop: practiceHistory.dotTop,
    width: practiceHistory.dot,
    height: practiceHistory.dot,
    borderRadius: radius.circle,
    backgroundColor: theme.color.text2,
  },
  body: { flex: 1, minWidth: 0, paddingTop: practiceHistory.timelineTextTop },
  heading: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: practiceHistory.titleNoteGap,
  },
  title: {
    ...textStyle(practiceHistoryText.stretchTitle),
    flexShrink: 1,
    color: theme.color.text,
  },
  place: {
    ...textStyle(practiceHistoryText.stretchPlace),
    color: theme.color.text3,
  },
  facts: {
    ...textStyle(practiceHistoryText.stretchFacts),
    color: theme.color.text2,
  },
  length: {
    ...textStyle(practiceHistoryText.stretchLength),
    paddingTop: practiceHistory.timelineValueTop,
    color: theme.color.text,
  },
  tags: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: practiceHistory.tagsGap,
    marginTop: practiceHistory.tagsTop,
  },
  pause: {
    ...textStyle(practiceHistoryText.pause),
    paddingTop: practiceHistory.timelineTextTop,
    color: theme.color.text3,
  },
}));

function StretchRow({ row }: { readonly row: PracticeStretchRow }) {
  const styles = useStyles();
  return (
    <View style={styles.row}>
      <Text style={styles.time}>{row.time}</Text>
      <View style={styles.rail}>
        <View style={styles.line} />
        <View style={styles.dot} />
      </View>
      <View style={styles.body}>
        <View style={styles.heading}>
          <Text numberOfLines={1} style={styles.title}>
            {row.title ?? CLICK_ONLY}
          </Text>
          {row.place === null ? null : (
            <Text style={styles.place}>{row.place}</Text>
          )}
        </View>
        <Text style={styles.facts}>{row.facts}</Text>
        <Badges labels={row.badges} />
      </View>
      <Text style={styles.length}>{row.length}</Text>
    </View>
  );
}

function Badges({ labels }: { readonly labels: readonly string[] }) {
  const styles = useStyles();
  if (labels.length === 0) return null;
  return (
    <View style={styles.tags}>
      {labels.map((label) => (
        <Badge key={label} variant="list" label={label} />
      ))}
    </View>
  );
}

function PauseRow({ text }: { readonly text: string }) {
  const styles = useStyles();
  return (
    <View style={[styles.row, styles.pauseRow]}>
      <View style={styles.timeSlot} />
      <View style={styles.rail}>
        <View style={styles.dashed} />
      </View>
      <Text style={styles.pause}>{text}</Text>
    </View>
  );
}

function Row({ row }: { readonly row: PracticeTimelineRow }) {
  return row.kind === 'pause' ? (
    <PauseRow text={row.text} />
  ) : (
    <StretchRow row={row} />
  );
}

export interface TimelineRowsProps {
  readonly entries: readonly TimelineEntry[];
  readonly setlistSize: SetlistSize;
}

export function TimelineRows({ entries, setlistSize }: TimelineRowsProps) {
  const { metronome } = useCompiledTools().hostOf(TOOL_ID.metronome);
  const custom = metronome.useCustomSoundViews();
  return (
    <View>
      {entries.map((entry, index) => (
        <Row
          key={`${entry.kind}-${String(index)}`}
          row={timelineRow(entry, setlistSize, custom, metronome)}
        />
      ))}
    </View>
  );
}
