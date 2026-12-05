import type { ToolPractice } from '@kitbag/core-plugin-api';
import {
  clockParts,
  clockTime,
  formatClockSeconds,
  groupSessions,
  HISTORY_GROUPING,
  HISTORY_GROUPINGS,
  historyGraph,
  longestBar,
  pad,
  periodStart,
  SECONDS_PER_MINUTE,
  SWIPE_DIRECTION,
  useHistoryPrefs,
  usePracticeHistory,
} from '@kitbag/core-state';

import { useSessionNames } from '../practice/useSessionNames.ts';

export const practice: ToolPractice = {
  useHistory: usePracticeHistory,
  usePrefs: useHistoryPrefs,
  useNames: useSessionNames,
  grouping: HISTORY_GROUPING,
  groupings: HISTORY_GROUPINGS,
  swipeDirection: SWIPE_DIRECTION,
  groupSessions,
  historyGraph,
  periodStart,
  longestBar,
  clock: {
    parts: clockParts,
    time: clockTime,
    format: formatClockSeconds,
    pad,
    secondsPerMinute: SECONDS_PER_MINUTE,
  },
};
