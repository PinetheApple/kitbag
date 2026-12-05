/* eslint-disable @typescript-eslint/no-deprecated */
import {
  PRACTICE_LOG_VERSION,
  type SavedPracticeSession,
} from '@kitbag/core-db';
import type { PracticeDetail } from '@kitbag/core-plugin-api';
import {
  configurePracticeHistory,
  metronomeStore,
  type PracticeHistoryRepository,
} from '@kitbag/core-state';
import { stretchOf } from '@kitbag/core-state/src/practice/repeat.test-helper.ts';
import { act } from 'react';
import { create, type ReactTestRenderer } from 'react-test-renderer';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { CustomSounds } from '../practice/timelineText.ts';
import { practiceOf } from './practice.ts';

(
  globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const overlay = vi.hoisted(() => ({
  start: vi.fn(() => Promise.resolve()),
  loadSaved: vi.fn(() => Promise.resolve()),
}));
const OLD_LOAD = vi.hoisted(() => ({
  kind: 'song',
  presetId: 7,
  name: 'Etude',
}));

vi.mock('expo-router', async () => {
  const { useEffect } = await import('react');
  return {
    useFocusEffect: (effect: () => void) => {
      useEffect(effect, [effect]);
    },
  };
});
vi.mock('@kitbag/core-state', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@kitbag/core-state')>()),
  getRepeatOverlay: () => overlay,
  sessionLoadOf: () => OLD_LOAD,
}));

const BPM = 96;
const SECONDS = 120;
const config = metronomeStore.getState();
const base = {
  startedAt: new Date(2026, 11, 1, 9),
  durationSeconds: SECONDS,
  avgBpm: BPM,
  setlistId: null,
  setlistName: null,
  songUuids: [],
};
const logged: SavedPracticeSession = {
  ...base,
  uuid: 'logged',
  log: {
    v: PRACTICE_LOG_VERSION,
    stretches: [
      stretchOf(config, 0, null, null, BPM),
      stretchOf(config, 2, { uuid: 'song-1', title: 'Etude' }, null, BPM),
    ],
  },
};
const old: SavedPracticeSession = { ...base, uuid: 'old', log: null };
const sessions = new Map([logged, old].map((s) => [s.uuid, s]));

const repo: PracticeHistoryRepository = {
  list: () => Promise.resolve([...sessions.values()]),
  stats: () => Promise.resolve({ sessions: 2, totalSeconds: 0, avgBpm: null }),
  get: (uuid) => Promise.resolve(sessions.get(uuid)),
  delete: vi.fn(() => Promise.resolve(undefined)),
  restore: () => Promise.resolve(),
};
configurePracticeHistory(() => repo);

const NO_SOUNDS: CustomSounds = [];
const practice = practiceOf({
  countInLabel: (bars) => `${String(bars)} bars`,
  polyRatioLabel: () => 'ratio',
  useCustomSoundViews: () => NO_SOUNDS,
});

const routes = { onLoaded: vi.fn(), onDeleted: vi.fn() };
let renderer: ReactTestRenderer | undefined;

beforeEach(() => {
  vi.clearAllMocks();
});

afterEach(() => {
  act(() => {
    renderer?.unmount();
  });
  renderer = undefined;
});

async function detailOf(uuid: string): Promise<() => PracticeDetail> {
  let seen: PracticeDetail | undefined;
  function Probe() {
    seen = practice.useDetail(uuid, routes);
    return null;
  }
  await act(async () => {
    renderer = create(<Probe />);
    await Promise.resolve();
  });
  return () => {
    if (seen === undefined) throw new Error('the probe did not render');
    return seen;
  };
}

describe('the practice session detail', () => {
  it('renders a logged session as ready-made rows', async () => {
    const detail = await detailOf(logged.uuid);
    expect(detail().session?.uuid).toBe(logged.uuid);
    expect(detail().timeline).toEqual([
      expect.objectContaining({
        kind: 'stretch',
        time: '0:00',
        title: null,
        place: null,
        length: '1:00',
        badges: ['Count-in 2 bars'],
      }),
      { kind: 'pause', text: 'Paused · 1 min' },
      expect.objectContaining({
        kind: 'stretch',
        time: '1:00',
        title: 'Etude',
      }),
    ]);
    expect(detail().load).toBeNull();
  });

  it('repeats a logged session and reports it loaded', async () => {
    const detail = await detailOf(logged.uuid);
    expect(detail().repeat?.setlistName).toBeNull();
    await act(async () => {
      detail().repeat?.start();
      await Promise.resolve();
    });
    expect(overlay.start).toHaveBeenCalledOnce();
    expect(routes.onLoaded).toHaveBeenCalledOnce();
  });

  it('offers to load what an old session played', async () => {
    const detail = await detailOf(old.uuid);
    expect(detail().timeline).toBeNull();
    expect(detail().repeat).toBeNull();
    expect(detail().load).toMatchObject({ name: OLD_LOAD.name, song: true });
    await act(async () => {
      detail().load?.start();
      await Promise.resolve();
    });
    expect(overlay.loadSaved).toHaveBeenCalledWith(OLD_LOAD);
    expect(routes.onLoaded).toHaveBeenCalledOnce();
  });

  it('removes the session and leaves', async () => {
    const detail = await detailOf(old.uuid);
    await act(async () => {
      detail().remove();
      await Promise.resolve();
    });
    expect(repo.delete).toHaveBeenCalledWith(old.uuid);
    expect(routes.onDeleted).toHaveBeenCalledOnce();
  });
});
