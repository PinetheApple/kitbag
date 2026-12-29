import type { PracticeHistory, ToolPractice } from '@kitbag/core-plugin-api';
import {
  clockParts,
  clockTime,
  formatClockSeconds,
  groupSessions,
  HISTORY_GROUPING,
  historyGraph,
  longestBar,
  pad,
  periodStart,
  useHistoryPrefs,
  usePracticeHistory,
  type PracticeHistoryStore,
} from '@kitbag/core-state';

import {
  dayMonth,
  daysAgoText,
  daysBetween,
  fullMonthName,
  monthName,
  weekdayDate,
  weekdayName,
} from '../dates.ts';
import { useSessionNames } from '../practice/useSessionNames.ts';
import {
  formatDuration,
  formatPracticeSummary,
} from '../settings/practiceText.ts';
import { SEPARATOR } from '../settings/separator.ts';
import {
  detailHookOf,
  listingOf,
  type PracticeMetronome,
} from './practiceDetail.ts';

const views = new WeakMap<PracticeHistoryStore, PracticeHistory>();

function historyView(state: PracticeHistoryStore): PracticeHistory {
  const cached = views.get(state);
  if (cached !== undefined) return cached;
  const { ready, failed, sessions, stats, deleted } = state;
  const { refresh, remove, undo, dismissDeleted } = state;
  const view = {
    ready,
    failed,
    sessions,
    stats,
    deleted: deleted === null ? null : { session: listingOf(deleted.session) },
    refresh,
    remove,
    undo,
    dismissDeleted,
  };
  views.set(state, view);
  return view;
}

function useHistory<T>(selector: (history: PracticeHistory) => T): T {
  return usePracticeHistory((state) => selector(historyView(state)));
}

export const practiceOf = (metronome: PracticeMetronome): ToolPractice => ({
  useHistory,
  usePrefs: useHistoryPrefs,
  useNames: useSessionNames,
  grouping: HISTORY_GROUPING,
  groupSessions,
  historyGraph,
  periodStart,
  longestBar,
  clock: {
    parts: clockParts,
    time: clockTime,
    format: formatClockSeconds,
    pad,
  },
  useDetail: detailHookOf(metronome),
  text: {
    separator: SEPARATOR,
    formatDuration,
    formatSummary: formatPracticeSummary,
    dates: {
      weekdayName,
      monthName,
      fullMonthName,
      dayMonth,
      weekdayDate,
      daysBetween,
      daysAgoText,
    },
  },
});
