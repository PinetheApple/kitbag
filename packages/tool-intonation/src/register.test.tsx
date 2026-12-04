/* eslint-disable @typescript-eslint/no-deprecated */
import { act } from 'react';
import { create, type ReactTestRenderer } from 'react-test-renderer';
import { describe, expect, it } from 'vitest';
import type { Json, ToolStore } from '@kitbag/core-plugin-api';

import {
  earRecord,
  startEarSession,
  answerEar,
  HISTORY_KEY,
  type SavedHistory,
} from './logic.ts';
import { register } from './register.tsx';
import {
  A3,
  fakeHost,
  type SavedData,
} from './screen/tuneByEar.test-helper.tsx';

(
  globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const FIFTH = 7;
const STARTED_AT = 1;
const SUMMARY = 'Hold notes in tune over the drone';
const LAST_TARGET = '5th above A3 · best ±15 ¢';

function Read({ use }: { readonly use: () => string }) {
  return <>{use()}</>;
}

function fifthOverA3() {
  const record = earRecord(answerEar(startEarSession(), 0), {
    id: String(STARTED_AT),
    startedAtMs: STARTED_AT,
    target: { rootMidi: A3, intervalIndex: FIFTH },
  });
  if (record === null) throw new Error('no record');
  return record;
}

function savedHistory(history: unknown[]): SavedData {
  return new Map([
    [HISTORY_KEY, JSON.parse(JSON.stringify({ history })) as Json],
  ]);
}

async function launch(saved?: SavedData) {
  const fakes = fakeHost(true, saved);
  const plugin = register(fakes.host);
  let renderer: ReactTestRenderer | undefined;
  await act(async () => {
    renderer = create(<Read use={plugin.useHomeSubtext} />);
    await Promise.resolve();
  });
  return { fakes, shown: () => renderer?.toJSON() };
}

function record(history: ToolStore<SavedHistory>) {
  act(() => {
    history.setState((s) => ({ history: [fifthOverA3(), ...s.history] }));
  });
}

describe('the Home subtext', () => {
  it('shows the summary until a session is saved, then the last target', async () => {
    const { fakes, shown } = await launch();
    expect(shown()).toBe(SUMMARY);
    record(fakes.history());
    expect(shown()).toBe(LAST_TARGET);
  });
});

describe('saved sessions', () => {
  it('keeps a finished session across a restart', async () => {
    const before = await launch();
    record(before.fakes.history());
    const after = await launch(before.fakes.saved);
    expect(after.fakes.history().getState().history).toEqual([fifthOverA3()]);
    expect(after.shown()).toBe(LAST_TARGET);
  });

  it('starts with no history when what was saved cannot be read', async () => {
    const saved = savedHistory([{ mode: 'tuneByEar', id: 1 }, null, 'x']);
    const { fakes, shown } = await launch(saved);
    expect(fakes.history().getState().history).toEqual([]);
    expect(shown()).toBe(SUMMARY);
  });

  it('keeps the readable sessions of a partly unreadable history', async () => {
    const saved = savedHistory([{ bestBand: 3 }, fifthOverA3()]);
    const { fakes, shown } = await launch(saved);
    expect(fakes.history().getState().history).toEqual([fifthOverA3()]);
    expect(shown()).toBe(LAST_TARGET);
  });
});
