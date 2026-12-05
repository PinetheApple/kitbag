import {
  createThemedStyles,
  practiceHistory,
  practiceHistoryText,
  space,
  textStyle,
} from '@kitbag/core-design';
import type {
  PracticeGroup,
  PracticeGrouping,
  PracticeListing,
  PracticeNames,
  PracticeSwipeDirection,
} from '@kitbag/core-plugin-api';
import { useCallback } from 'react';
import { Text, View } from 'react-native';

import { usePracticeHistoryTool } from '../context.ts';
import { groupLabel, groupTotal, sessionRowText } from '../text/historyText.ts';
import { SessionRow } from './SessionRow.tsx';
import type { LayoutHandler } from './usePracticeHistoryScreen.ts';

const useStyles = createThemedStyles((theme) => ({
  section: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingTop: practiceHistory.sectionTop,
    paddingBottom: practiceHistory.sectionBottom,
    paddingHorizontal: space.screenInset,
  },
  label: {
    ...textStyle(practiceHistoryText.section),
    color: theme.color.text2,
  },
  total: {
    ...textStyle(practiceHistoryText.sectionTotal),
    color: theme.color.text2,
  },
}));

export interface HistoryRowHandlers {
  readonly onOpen: (uuid: string) => void;
  readonly onActions: (session: PracticeListing) => void;
  readonly onDelete: (session: PracticeListing) => Promise<boolean>;
}

interface GroupProps extends HistoryRowHandlers {
  readonly group: PracticeGroup;
  readonly grouping: PracticeGrouping;
  readonly now: Date;
  readonly names: PracticeNames;
  readonly swipe: PracticeSwipeDirection;
  readonly selected: string | null;
  readonly onLayoutGroup: (start: Date, y: number) => void;
}

function Group({
  group,
  grouping,
  now,
  names,
  swipe,
  selected,
  onLayoutGroup,
  ...handlers
}: GroupProps) {
  const styles = useStyles();
  const { practice } = usePracticeHistoryTool().host;
  const layout: LayoutHandler = useCallback(
    (event) => {
      onLayoutGroup(group.start, event.nativeEvent.layout.y);
    },
    [onLayoutGroup, group.start],
  );
  return (
    <View onLayout={layout}>
      <View style={styles.section}>
        <Text accessibilityRole="header" style={styles.label}>
          {groupLabel(practice, group.start, grouping, now)}
        </Text>
        <Text style={styles.total}>
          {groupTotal(practice, group, grouping)}
        </Text>
      </View>
      {group.sessions.map((session) => (
        <SessionRow
          key={session.uuid}
          session={session}
          text={sessionRowText(practice, session, grouping, now, names)}
          length={practice.clock.format(session.durationSeconds)}
          selected={selected === session.uuid}
          swipe={swipe}
          {...handlers}
        />
      ))}
    </View>
  );
}

export interface HistoryListProps extends HistoryRowHandlers {
  readonly groups: readonly PracticeGroup[];
  readonly grouping: PracticeGrouping;
  readonly now: Date;
  readonly names: PracticeNames;
  readonly swipe: PracticeSwipeDirection;
  readonly selected: string | null;
  readonly onLayoutGroup: (start: Date, y: number) => void;
  readonly onLayout: LayoutHandler;
}

export function HistoryList({ groups, onLayout, ...rest }: HistoryListProps) {
  return (
    <View onLayout={onLayout}>
      {groups.map((group) => (
        <Group key={group.start.getTime()} group={group} {...rest} />
      ))}
    </View>
  );
}
