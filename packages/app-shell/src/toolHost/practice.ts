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

import { useSessionNames } from '../practice/useSessionNames.ts';

export const practice: ToolPractice = {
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
};
