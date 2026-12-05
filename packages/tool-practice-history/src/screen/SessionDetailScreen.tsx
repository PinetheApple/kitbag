import {
  AppBar,
  type AppBarAction,
  Button,
  createThemedStyles,
  practiceHistory,
  practiceHistoryText,
  screenFrameInsets,
  size,
  space,
  textStyle,
} from '@kitbag/core-design';
import type { PracticeDetail, PracticeListing } from '@kitbag/core-plugin-api';
import { useMemo, type ReactNode } from 'react';
import { ScrollView, Text, View } from 'react-native';

import { usePracticeHistoryTool } from '../context.ts';
import { SESSION_PARAM } from '../manifest.ts';
import {
  detailHeading,
  LOAD_HINT,
  loadLabel,
  OLD_SESSION_NOTE,
  repeatHint,
  summaryHint,
} from '../text/detailText.ts';
import { OldSessionSongs } from './OldSessionSongs.tsx';
import { DELETE_SESSION_LABEL } from './SessionActionsSheet.tsx';
import { TimelineRows } from './TimelineRows.tsx';

const useStyles = createThemedStyles((theme) => ({
  screen: { flex: 1, backgroundColor: theme.color.bg },
  scroll: { flex: 1 },
  content: {
    paddingTop: practiceHistory.bodyTop,
    paddingHorizontal: space.screenInset,
    gap: practiceHistory.bodyGap,
  },
  summary: {
    alignItems: 'center',
    paddingTop: practiceHistory.summaryTop,
    paddingBottom: practiceHistory.summaryBottom,
  },
  total: {
    ...textStyle(practiceHistoryText.summary),
    color: theme.color.text,
  },
  hint: {
    ...textStyle(practiceHistoryText.summaryHint),
    color: theme.color.text2,
  },
  section: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingTop: practiceHistory.flushSectionTop,
  },
  label: {
    ...textStyle(practiceHistoryText.section),
    color: theme.color.text2,
  },
  aside: {
    ...textStyle(practiceHistoryText.sectionTotal),
    color: theme.color.text2,
  },
  note: {
    ...textStyle(practiceHistoryText.note),
    paddingVertical: practiceHistory.oldNoteV,
    paddingHorizontal: practiceHistory.oldNoteH,
    color: theme.color.text2,
  },
  foot: {
    gap: practiceHistory.footGap,
    paddingTop: practiceHistory.footTop,
    paddingBottom: practiceHistory.footBottom,
    paddingHorizontal: space.screenInset,
    borderTopWidth: size.stroke,
    borderTopColor: theme.color.line,
    backgroundColor: theme.color.bg,
  },
  footHint: {
    ...textStyle(practiceHistoryText.note),
    textAlign: 'center',
    color: theme.color.text2,
  },
}));

function Section({
  label,
  aside,
}: {
  readonly label: string;
  readonly aside: string;
}) {
  const styles = useStyles();
  return (
    <View style={styles.section}>
      <Text accessibilityRole="header" style={styles.label}>
        {label}
      </Text>
      <Text style={styles.aside}>{aside}</Text>
    </View>
  );
}

function Foot({
  children,
  hint,
}: {
  readonly children: ReactNode;
  readonly hint: string;
}) {
  const styles = useStyles();
  return (
    <View style={styles.foot}>
      {children}
      <Text style={styles.footHint}>{hint}</Text>
    </View>
  );
}

function Body({
  detail,
  session,
}: {
  readonly detail: PracticeDetail;
  readonly session: PracticeListing;
}) {
  const styles = useStyles();
  const names = usePracticeHistoryTool().host.practice.useNames();
  if (detail.timeline !== null)
    return (
      <>
        <Section label="In the order played" aside="play time" />
        <TimelineRows rows={detail.timeline} />
      </>
    );
  return (
    <>
      <Section label="Songs" aside="order not recorded" />
      <OldSessionSongs songUuids={session.songUuids} songTitle={names.song} />
      <Text style={styles.note}>{OLD_SESSION_NOTE}</Text>
    </>
  );
}

function Action({ detail }: { readonly detail: PracticeDetail }) {
  const { repeat, load } = detail;
  if (repeat !== null)
    return (
      <Foot hint={repeatHint(repeat)}>
        <Button
          variant="primary"
          icon="repeat"
          label="Repeat this session"
          onPress={repeat.start}
        />
      </Foot>
    );
  if (load !== null)
    return (
      <Foot hint={LOAD_HINT}>
        <Button
          variant="ghost"
          icon={load.isSong ? 'song' : 'setlist'}
          label={loadLabel(load)}
          onPress={load.start}
        />
      </Foot>
    );
  return null;
}

function useRoutedDetail(onBack: () => void): PracticeDetail {
  const { host, openMetronome } = usePracticeHistoryTool();
  const uuid = host.navigation.useParams()[SESSION_PARAM] ?? '';
  const routes = useMemo(
    () => ({ onLoaded: openMetronome, onDeleted: onBack }),
    [openMetronome, onBack],
  );
  return host.practice.useDetail(uuid, routes);
}

export function SessionDetailScreen() {
  const styles = useStyles();
  const { host } = usePracticeHistoryTool();
  const { practice } = host;
  const insets = host.screen.useInsets();
  const onBack = host.screen.useBack();
  const names = practice.useNames();
  const detail = useRoutedDetail(onBack);
  const actions: readonly AppBarAction[] = useMemo(
    () => [
      {
        icon: 'delete',
        label: DELETE_SESSION_LABEL,
        onPress: detail.remove,
      },
    ],
    [detail.remove],
  );
  const { session } = detail;
  const heading =
    session === null
      ? null
      : detailHeading(practice, session.startedAt, detail.now);
  const framed = screenFrameInsets(insets);
  return (
    <View style={[styles.screen, framed]}>
      <AppBar
        flush
        title={heading?.title ?? ''}
        subtitle={heading?.subtitle}
        onBack={onBack}
        actions={session === null ? [] : actions}
      />
      {session === null ? null : (
        <>
          <ScrollView
            style={styles.scroll}
            contentContainerStyle={styles.content}
          >
            <View style={styles.summary}>
              <Text style={styles.total}>
                {practice.clock.format(session.durationSeconds)}
              </Text>
              <Text style={styles.hint}>
                {summaryHint(practice, session, names)}
              </Text>
            </View>
            <Body detail={detail} session={session} />
          </ScrollView>
          <Action detail={detail} />
        </>
      )}
    </View>
  );
}
