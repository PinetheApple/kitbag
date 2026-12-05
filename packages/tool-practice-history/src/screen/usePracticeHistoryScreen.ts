import type { PracticeListing } from '@kitbag/core-plugin-api';
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ComponentProps,
  type ComponentRef,
} from 'react';
import type { ScrollView, View } from 'react-native';

import { usePracticeHistoryTool } from '../context.ts';
import { deletedMessage, sessionRowText } from '../text/historyText.ts';

export type LayoutHandler = NonNullable<
  ComponentProps<typeof View>['onLayout']
>;
type LayoutEvent = Parameters<LayoutHandler>[0];

function useScrollToGroup() {
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const listTop = useRef(0);
  const groupTops = useRef(new Map<number, number>());
  const onListLayout = useCallback((event: LayoutEvent) => {
    listTop.current = event.nativeEvent.layout.y;
  }, []);
  const onLayoutGroup = useCallback((start: Date, y: number) => {
    groupTops.current.set(start.getTime(), y);
  }, []);
  const scrollToGroup = useCallback((start: Date) => {
    const y = groupTops.current.get(start.getTime());
    if (y !== undefined) scroll.current?.scrollTo({ y: listTop.current + y });
  }, []);
  return { scroll, onListLayout, onLayoutGroup, scrollToGroup };
}

function useHistoryActions() {
  const { practice } = usePracticeHistoryTool().host;
  const remove = practice.useHistory((s) => s.remove);
  const [target, setTarget] = useState<PracticeListing | null>(null);
  const onActions = useCallback((session: PracticeListing) => {
    setTarget(session);
  }, []);
  const closeActions = useCallback(() => {
    setTarget(null);
  }, []);
  const onDelete = useCallback(
    (session: PracticeListing) =>
      remove(session.uuid).then(
        () => true,
        (error: unknown) => {
          console.warn('[kitbag] could not delete the practice session', error);
          return false;
        },
      ),
    [remove],
  );
  return { target, onActions, closeActions, onDelete };
}

function useFocusedNow(refresh: () => Promise<void>): Date {
  const { navigation } = usePracticeHistoryTool().host;
  const [now, setNow] = useState(() => new Date());
  navigation.useFocus(
    useCallback(() => {
      setNow(new Date());
      void refresh();
    }, [refresh]),
  );
  return now;
}

export function usePracticeHistoryScreen() {
  const { practice } = usePracticeHistoryTool().host;
  const refresh = practice.useHistory((s) => s.refresh);
  const sessions = practice.useHistory((s) => s.sessions);
  const stats = practice.useHistory((s) => s.stats);
  const ready = practice.useHistory((s) => s.ready);
  const failed = practice.useHistory((s) => s.failed);
  const deleted = practice.useHistory((s) => s.deleted);
  const undo = practice.useHistory((s) => s.undo);
  const dismissDeleted = practice.useHistory((s) => s.dismissDeleted);
  const grouping = practice.usePrefs((s) => s.grouping);
  const setGrouping = practice.usePrefs((s) => s.setGrouping);
  const swipe = practice.usePrefs((s) => s.swipeDirection);
  useEffect(() => dismissDeleted, [dismissDeleted]);
  const now = useFocusedNow(refresh);
  const groups = useMemo(
    () => practice.groupSessions(sessions, grouping),
    [practice, sessions, grouping],
  );
  const bars = useMemo(
    () => practice.historyGraph(sessions, grouping, now),
    [practice, sessions, grouping, now],
  );
  const names = practice.useNames();
  const actions = useHistoryActions();
  const undoDelete = useCallback(() => {
    undo().catch((error: unknown) => {
      console.warn('[kitbag] could not restore the practice session', error);
    });
  }, [undo]);
  const targetTitle =
    actions.target === null
      ? ''
      : sessionRowText(practice, actions.target, grouping, now, names).title;
  return {
    ready,
    failed,
    refresh,
    sessions,
    stats,
    grouping,
    setGrouping,
    swipe,
    now,
    groups,
    bars,
    names,
    actions,
    targetTitle,
    deletedText:
      deleted === null ? null : deletedMessage(practice, deleted.session, now),
    undoDelete,
    dismissDeleted,
    ...useScrollToGroup(),
  };
}
