import {
  AppBar,
  createThemedStyles,
  EmptyState,
  practiceHistory,
  practiceHistoryText,
  screenFrameInsets,
  SegmentedControl,
  Snackbar,
  snackbar,
  space,
  textStyle,
  TRY_AGAIN_LABEL,
  UNDO_LABEL,
  type SegmentOption,
} from '@kitbag/core-design';
import type { PracticeGrouping, PracticeTotals } from '@kitbag/core-plugin-api';
import { useCallback, useMemo } from 'react';
import { ScrollView, Text, View } from 'react-native';

import { usePracticeHistoryTool } from '../context.ts';
import { HistoryGraph } from './HistoryGraph.tsx';
import { HistoryList } from './HistoryList.tsx';
import { SessionActionsSheet } from './SessionActionsSheet.tsx';
import { usePracticeHistoryScreen } from './usePracticeHistoryScreen.ts';

const GROUPING_OPTIONS: readonly SegmentOption<PracticeGrouping>[] = [
  { value: 'day', label: 'Day' },
  { value: 'week', label: 'Week' },
  { value: 'month', label: 'Month' },
];

const useStyles = createThemedStyles((theme) => ({
  screen: { flex: 1, backgroundColor: theme.color.bg },
  scroll: { flex: 1 },
  content: { paddingBottom: space.screenInset },
  head: {
    paddingTop: practiceHistory.bodyTop,
    paddingHorizontal: space.screenInset,
    gap: practiceHistory.bodyGap,
  },
  totals: {
    ...textStyle(practiceHistoryText.totals),
    paddingTop: practiceHistory.totalsTop,
    paddingBottom: practiceHistory.totalsBottom,
    color: theme.color.text2,
  },
  lead: {
    ...textStyle(practiceHistoryText.totalsLead),
    color: theme.color.text,
  },
}));

function Totals({ stats }: { readonly stats: PracticeTotals | null }) {
  const styles = useStyles();
  const { text } = usePracticeHistoryTool().host.practice;
  if (stats === null) return null;
  const { lead, detail } = text.formatSummary(stats);
  if (lead === null) return <Text style={styles.totals}>{detail}</Text>;
  return (
    <Text style={styles.totals}>
      <Text style={styles.lead}>{lead}</Text>
      {` ${detail}`}
    </Text>
  );
}

export function PracticeHistoryScreen() {
  const styles = useStyles();
  const { host, openSession, openMetronome } = usePracticeHistoryTool();
  const insets = host.screen.useInsets();
  const onBack = host.screen.useBack();
  const model = usePracticeHistoryScreen();
  const { actions } = model;
  const frame = useMemo(
    () => [styles.screen, screenFrameInsets(insets)],
    [styles.screen, insets],
  );
  const empty = model.ready && !model.failed && model.sessions.length === 0;
  const { refresh } = model;
  const retry = useCallback(() => {
    void refresh();
  }, [refresh]);
  return (
    <View style={frame}>
      <AppBar flush title="Practice history" onBack={onBack} />
      {model.failed ? (
        <EmptyState
          variant="list"
          icon="warning"
          title="Practice history could not be opened"
          reason="The saved sessions failed to load. The metronome still records new ones."
          actionIcon="reset"
          action={{ label: TRY_AGAIN_LABEL, onPress: retry }}
          option={null}
        />
      ) : empty ? (
        <EmptyState
          variant="list"
          icon="practice"
          title="No sessions yet"
          reason="Play the metronome, tap End on the practice pill, then Save. The session shows up here."
          actionIcon="metronome"
          action={{ label: 'Open metronome', onPress: openMetronome }}
          option={null}
        />
      ) : (
        <ScrollView
          ref={model.scroll}
          style={styles.scroll}
          contentContainerStyle={styles.content}
        >
          <View style={styles.head}>
            <Totals stats={model.stats} />
            <SegmentedControl
              fill
              size="tab"
              accessibilityLabel="Group sessions by"
              options={GROUPING_OPTIONS}
              selected={model.grouping}
              onSelect={model.setGrouping}
            />
            <HistoryGraph
              bars={model.bars}
              grouping={model.grouping}
              onBarPress={model.scrollToGroup}
            />
          </View>
          <HistoryList
            groups={model.groups}
            grouping={model.grouping}
            now={model.now}
            names={model.names}
            swipe={model.swipe}
            selected={actions.target?.uuid ?? null}
            onOpen={openSession}
            onActions={actions.onActions}
            onDelete={actions.onDelete}
            onLayoutGroup={model.onLayoutGroup}
            onLayout={model.onListLayout}
          />
        </ScrollView>
      )}
      {model.deletedText === null ? null : (
        <Snackbar
          message={model.deletedText}
          actionLabel={UNDO_LABEL}
          onAction={model.undoDelete}
          onTimeout={model.dismissDeleted}
          bottom={insets.bottom + snackbar.aboveSheet}
        />
      )}
      <SessionActionsSheet
        target={actions.target}
        title={model.targetTitle}
        bottomInset={insets.bottom}
        onOpen={openSession}
        onDelete={actions.onDelete}
        onDismiss={actions.closeActions}
      />
    </View>
  );
}
