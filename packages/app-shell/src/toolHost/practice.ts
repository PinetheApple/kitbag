import type { ToolPractice } from '@kitbag/core-plugin-api';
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
import { detailHookOf, type PracticeMetronome } from './practiceDetail.ts';

export const practiceOf = (metronome: PracticeMetronome): ToolPractice => ({
  useHistory: usePracticeHistory,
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
