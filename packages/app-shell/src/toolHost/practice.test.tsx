/* eslint-disable @typescript-eslint/no-deprecated */
import type { PracticeSessionListing, Preferences } from '@kitbag/core-db';
import type { PracticeHistory, PracticePrefs } from '@kitbag/core-plugin-api';
import {
  configureHistoryPrefsPersistence,
  configurePracticeHistory,
  HISTORY_GROUPING,
  type PracticeHistoryRepository,
} from '@kitbag/core-state';
import { act } from 'react';
import { create, type ReactTestRenderer } from 'react-test-renderer';
import { afterEach, describe, expect, it } from 'vitest';

import { historyPrefsPreference } from '../runtime/historyPrefsPreference.ts';
import { practiceOf } from './practice.ts';

(
  globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const SESSION_SECONDS = 600;
const SESSION_BPM = 96;
const SWIPE_RIGHT = 'right';
const STATS = {
  sessions: 1,
  totalSeconds: SESSION_SECONDS,
  avgBpm: SESSION_BPM,
};

const listing: PracticeSessionListing = {
  uuid: 'session-1',
  startedAt: new Date(2026, 11, 1, 9),
  durationSeconds: SESSION_SECONDS,
  avgBpm: SESSION_BPM,
  setlistId: null,
  setlistName: null,
  songUuids: [],
};

const rows = new Map([[listing.uuid, listing]]);
const repo: PracticeHistoryRepository = {
  list: () => Promise.resolve([...rows.values()]),
  stats: () => Promise.resolve(STATS),
  get: (uuid) => {
    const row = rows.get(uuid);
    return Promise.resolve(row && { ...row, log: null });
  },
  delete: (uuid) => {
    const row = rows.get(uuid);
    rows.delete(uuid);
    return Promise.resolve(
      row && {
        session: { ...row, log: null },
        stored: {
          uuid: row.uuid,
          startTime: row.startedAt,
          durationSeconds: row.durationSeconds,
          avgBpm: row.avgBpm,
          setlistId: row.setlistId,
          setlistName: row.setlistName,
          songsPlayed: null,
          log: null,
        },
      },
    );
  },
  restore: (deleted) => {
    rows.set(deleted.session.uuid, deleted.session);
    return Promise.resolve();
  },
};

const stored = new Map<string, string>([
  ['practice_history_swipe_direction', SWIPE_RIGHT],
]);
const preferences: Preferences = {
  get: (key) => stored.get(key),
  set: (key, value) => {
    stored.set(key, value);
    return Promise.resolve();
  },
};

configurePracticeHistory(() => repo);
configureHistoryPrefsPersistence(historyPrefsPreference(() => preferences));

const practice = practiceOf({
  countInLabel: String,
  polyRatioLabel: () => '',
  useCustomSoundViews: () => [],
});

const HISTORY_KEYS = [
  'deleted',
  'dismissDeleted',
  'failed',
  'ready',
  'refresh',
  'remove',
  'sessions',
  'stats',
  'undo',
];

let renderer: ReactTestRenderer | undefined;

afterEach(() => {
  act(() => {
    renderer?.unmount();
  });
  renderer = undefined;
});

function probe() {
  const seen: { history?: PracticeHistory; prefs?: PracticePrefs } = {};
  function Probe() {
    seen.history = practice.useHistory((history) => history);
    seen.prefs = practice.usePrefs((prefs) => prefs);
    return null;
  }
  act(() => {
    renderer = create(<Probe />);
  });
  return () => {
    const { history, prefs } = seen;
    if (history === undefined || prefs === undefined)
      throw new Error('the probe did not render');
    return { history, prefs };
  };
}

describe('the practice history slice', () => {
  it('lists sessions, deletes one and undoes the delete', async () => {
    const read = probe();
    await act(() => read().history.refresh());
    expect(read().history.sessions.map((s) => s.uuid)).toEqual([listing.uuid]);
    expect(read().history.stats).toEqual(STATS);
    await act(() => read().history.remove(listing.uuid));
    expect(read().history.sessions).toEqual([]);
    expect(read().history.deleted?.session.uuid).toBe(listing.uuid);
    await act(() => read().history.undo());
    expect(read().history.sessions.map((s) => s.uuid)).toEqual([listing.uuid]);
    expect(read().history.deleted).toBeNull();
  });

  it('hands tools only the fields the contract names', async () => {
    const read = probe();
    await act(() => read().history.refresh());
    await act(() => read().history.remove(listing.uuid));
    const { history } = read();
    expect(Object.keys(history).sort()).toEqual(HISTORY_KEYS);
    expect(Object.keys(history.deleted ?? {})).toEqual(['session']);
    expect(history.deleted?.session).toEqual(listing);
    await act(() => read().history.undo());
  });

  it('keeps grouping and swipe direction under their existing preference keys', () => {
    const read = probe();
    act(() => {
      read().prefs.setGrouping(practice.grouping.week);
    });
    expect(read().prefs.grouping).toBe(HISTORY_GROUPING.week);
    expect(read().prefs.swipeDirection).toBe(SWIPE_RIGHT);
    expect(Object.fromEntries(stored)).toEqual({
      practice_history_grouping: 'week',
      practice_history_swipe_direction: SWIPE_RIGHT,
    });
  });

  it('groups and graphs sessions by the chosen period', () => {
    const now = new Date(2026, 11, 3);
    const [group] = practice.groupSessions([listing], practice.grouping.week);
    expect(group?.totalSeconds).toBe(SESSION_SECONDS);
    const bars = practice.historyGraph([listing], practice.grouping.week, now);
    expect(bars.at(-1)).toMatchObject({
      seconds: SESSION_SECONDS,
      current: true,
    });
    expect(practice.longestBar(bars)).toBe(SESSION_SECONDS);
    expect(practice.clock.format(SESSION_SECONDS)).toBe('10:00');
  });
});
