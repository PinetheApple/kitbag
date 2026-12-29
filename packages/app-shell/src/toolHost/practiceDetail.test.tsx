/* eslint-disable @typescript-eslint/no-deprecated */
import {
  loggedSettingsOf,
  presetFieldsOfLogged,
  PRACTICE_LOG_VERSION,
  type LoggedStretch,
  type SavedPracticeSession,
} from '@kitbag/core-db';
import { customSoundId } from '@kitbag/core-native';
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
const library = vi.hoisted(() => ({
  setlists: [{ setlist: { id: 3, uuid: 'set-1', name: 'Gig' }, songCount: 5 }],
  entries: { 3: [{ kind: 'preset', preset: { id: 7 }, item: { id: 11 } }] },
  presets: [{ id: 7, uuid: 'song-1', name: 'Etude' }],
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
  useLibrary: <T,>(select: (state: typeof library) => T) => select(library),
}));

const BPM = 96;
const CUSTOM_ID = customSoundId(0);
const CUSTOM: CustomSounds = [
  {
    id: CUSTOM_ID,
    sound: { slot: 0, uuid: 'clave', name: 'Clave', fileName: 'clave.wav' },
    available: true,
  },
];
const config = metronomeStore.getState();

function withCustomSound(stretch: LoggedStretch): LoggedStretch {
  if (stretch.settings === null) return stretch;
  const fields = presetFieldsOfLogged(stretch.settings);
  const settings = loggedSettingsOf({
    ...fields,
    beatsPerBar: 3,
    denominator: 4,
    sound: CUSTOM_ID,
    perAccentSounds: new Uint8Array([CUSTOM_ID, CUSTOM_ID]),
  });
  return { ...stretch, settings };
}

const base = {
  startedAt: new Date(2026, 11, 1, 9),
  durationSeconds: 120,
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
      withCustomSound(stretchOf(config, 0, null, null, BPM)),
      stretchOf(
        config,
        2,
        { uuid: 'song-1', title: 'Etude' },
        { uuid: 'set-1', name: 'Gig', position: 2 },
        BPM,
      ),
    ],
  },
};
const oldSong: SavedPracticeSession = {
  ...base,
  uuid: 'old-song',
  songUuids: ['song-1'],
  log: null,
};
const oldSetlist: SavedPracticeSession = {
  ...base,
  uuid: 'old-setlist',
  setlistId: 3,
  setlistName: 'Gig',
  log: null,
};
const sessions = new Map([logged, oldSong, oldSetlist].map((s) => [s.uuid, s]));

const repo: PracticeHistoryRepository = {
  list: () => Promise.resolve([...sessions.values()]),
  stats: () => Promise.resolve({ sessions: 3, totalSeconds: 0, avgBpm: null }),
  get: (uuid) => Promise.resolve(sessions.get(uuid)),
  delete: vi.fn(() => Promise.resolve(undefined)),
  restore: () => Promise.resolve(),
};
configurePracticeHistory(() => repo);

const practice = practiceOf({
  countInLabel: (bars) => `${String(bars)} bars`,
  polyRatioLabel: () => 'ratio',
  useCustomSoundViews: () => CUSTOM,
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

async function settle(action: (() => void) | undefined) {
  await act(async () => {
    action?.();
    await Promise.resolve();
  });
}

describe('the practice session detail', () => {
  it('hands over the session without its log', async () => {
    const detail = await detailOf(logged.uuid);
    expect(detail().session).toEqual({ ...base, uuid: logged.uuid });
  });

  it('renders a logged session as ready-made rows', async () => {
    const detail = await detailOf(logged.uuid);
    expect(detail().timeline).toEqual([
      {
        kind: 'stretch',
        time: '0:00',
        title: null,
        place: null,
        facts: '96 BPM · 3/4 · Quarters · Clave',
        badges: ['Count-in 2 bars'],
        length: '1:00',
      },
      { kind: 'pause', text: 'Paused · 1 min' },
      expect.objectContaining({
        kind: 'stretch',
        time: '1:00',
        title: 'Etude',
        place: '2 of 5',
      }),
    ]);
    expect(detail().load).toBeNull();
  });

  it('repeats a setlist session and reports it loaded', async () => {
    const detail = await detailOf(logged.uuid);
    expect(detail().repeat?.setlistName).toBe('Gig');
    await settle(detail().repeat?.start);
    expect(overlay.start).toHaveBeenCalledOnce();
    expect(routes.onLoaded).toHaveBeenCalledOnce();
  });

  it('offers to load the song an old session played', async () => {
    const detail = await detailOf(oldSong.uuid);
    expect(detail().timeline).toBeNull();
    expect(detail().repeat).toBeNull();
    expect(detail().load).toMatchObject({ name: 'Etude', isSong: true });
    await settle(detail().load?.start);
    expect(overlay.loadSaved).toHaveBeenCalledWith({
      kind: 'song',
      presetId: 7,
      name: 'Etude',
    });
    expect(routes.onLoaded).toHaveBeenCalledOnce();
  });

  it('offers to load the setlist an old session played', async () => {
    const detail = await detailOf(oldSetlist.uuid);
    expect(detail().load).toMatchObject({ name: 'Gig', isSong: false });
  });

  it('removes the session and leaves', async () => {
    const detail = await detailOf(oldSong.uuid);
    await settle(detail().remove);
    expect(repo.delete).toHaveBeenCalledWith(oldSong.uuid);
    expect(routes.onDeleted).toHaveBeenCalledOnce();
  });
});
