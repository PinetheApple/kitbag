/* eslint-disable @typescript-eslint/no-deprecated */
import type { Json } from '@kitbag/core-plugin-api';
import { act } from 'react';
import { create, type ReactTestRenderer } from 'react-test-renderer';
import { describe, expect, it } from 'vitest';

import { flushToolStores } from '@kitbag/core-state/src/toolStore/toolStoreRegistry.ts';

import { INITIAL_STATE, IntonationContext } from './context.ts';
import { trainerDrone } from './drone.ts';
import { createHistoryStore, sessionRecorder } from './historyStore.ts';
import {
  answerEar,
  earRecord,
  HISTORY_KEY,
  startEarSession,
  type IntonationHistory,
  type IntonationSessionRecord,
} from './logic.ts';
import { register } from './register.tsx';
import {
  A3,
  deferred,
  fakeHost,
  type SavedData,
} from './screen/tuneByEar.test-helper.tsx';
import { useTrainerHistory } from './screen/useTrainerHistory.ts';

(
  globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const FIFTH = 7;
const TARGET = { rootMidi: A3, intervalIndex: FIFTH };
const SUMMARY = 'Hold notes in tune over the drone';
const LAST_TARGET = '5th above A3 · best ±15 ¢';
const IN_BAND_CENTS = 0;
const OUT_OF_BAND_CENTS = 30;
const TWO_OF_THREE = 2 / 3;

type Fakes = ReturnType<typeof fakeHost>;

function earSession(
  startedAtMs: number,
  misses: readonly number[] = [IN_BAND_CENTS],
): IntonationSessionRecord {
  const record = earRecord(misses.reduce(answerEar, startEarSession()), {
    id: String(startedAtMs),
    startedAtMs,
    target: TARGET,
  });
  if (record === null) throw new Error('no record');
  return record;
}

function savedHistory(history: unknown[]): SavedData {
  return new Map([
    [HISTORY_KEY, JSON.parse(JSON.stringify({ history })) as Json],
  ]);
}

function ids(history: IntonationHistory): string[] {
  return history.map((record) => record.id);
}

function savedIds(fakes: Fakes): string[] {
  const saved = fakes.saved.get(HISTORY_KEY) as {
    history: IntonationHistory;
  } | null;
  return ids(saved?.history ?? []);
}

async function launchHome(saved?: SavedData) {
  const fakes = fakeHost(true, saved);
  const plugin = register(fakes.host);
  function Home() {
    return <>{plugin.useHomeSubtext()}</>;
  }
  let renderer: ReactTestRenderer | undefined;
  await act(async () => {
    renderer = create(<Home />);
    await Promise.resolve();
  });
  return { fakes, shown: () => renderer?.toJSON() };
}

interface TrainerHistory {
  onRecord: (record: IntonationSessionRecord) => void;
  bestRatio: number | null;
}

async function openTrainer(fakes: Fakes): Promise<TrainerHistory> {
  const { host } = fakes;
  const history = createHistoryStore(host);
  const tool = {
    host,
    store: host.store.createToolStore(INITIAL_STATE),
    history,
    recordSession: sessionRecorder(history),
    useDrone: trainerDrone(host),
  };
  const seen: TrainerHistory = { onRecord: () => undefined, bestRatio: null };
  function Probe() {
    Object.assign(seen, useTrainerHistory('tuneByEar', TARGET));
    return null;
  }
  await act(async () => {
    create(
      <IntonationContext.Provider value={tool}>
        <Probe />
      </IntonationContext.Provider>,
    );
    await Promise.resolve();
  });
  return seen;
}

async function loaded(fakes: Fakes) {
  await act(async () => {
    await fakes.history().hydrated;
  });
}

describe('saved sessions', () => {
  it('keeps a finished session across a restart', async () => {
    const before = await launchHome();
    const trainer = await openTrainer(before.fakes);
    act(() => {
      trainer.onRecord(earSession(1));
    });
    await flushToolStores();
    const after = await launchHome(before.fakes.saved);
    expect(after.fakes.history().getState().history).toEqual([earSession(1)]);
    expect(after.shown()).toBe(LAST_TARGET);
  });

  it('reads the best for a target from sessions saved before a restart', async () => {
    const before = fakeHost();
    const first = await openTrainer(before);
    await loaded(before);
    const twoOfThree = [IN_BAND_CENTS, IN_BAND_CENTS, OUT_OF_BAND_CENTS];
    act(() => {
      first.onRecord(earSession(1, twoOfThree));
    });
    await flushToolStores();
    const after = fakeHost(true, before.saved);
    const reopened = await openTrainer(after);
    await loaded(after);
    expect(reopened.bestRatio).toBeCloseTo(TWO_OF_THREE);
  });

  it('keeps saved sessions when one is recorded while they load', async () => {
    const load = deferred<undefined>();
    const fakes = fakeHost(true, savedHistory([earSession(1)]), load.promise);
    const trainer = await openTrainer(fakes);
    act(() => {
      trainer.onRecord(earSession(2));
    });
    await act(async () => {
      load.resolve(undefined);
      await fakes.history().hydrated;
      await Promise.resolve();
    });
    expect(ids(fakes.history().getState().history)).toEqual(['2', '1']);
    await flushToolStores();
    expect(savedIds(fakes)).toEqual(['2', '1']);
  });

  it('starts with no history when what was saved cannot be read', async () => {
    const saved = savedHistory([{ mode: 'tuneByEar', id: 1 }, null, 'x']);
    const { fakes, shown } = await launchHome(saved);
    expect(fakes.history().getState().history).toEqual([]);
    expect(shown()).toBe(SUMMARY);
  });

  it('keeps the readable sessions of a partly unreadable history', async () => {
    const saved = savedHistory([{ bestBand: 3 }, earSession(1)]);
    const { fakes, shown } = await launchHome(saved);
    expect(fakes.history().getState().history).toEqual([earSession(1)]);
    expect(shown()).toBe(LAST_TARGET);
  });
});
