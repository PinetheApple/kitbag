/* eslint-disable @typescript-eslint/no-deprecated */
import { act } from 'react';
import { create, type ReactTestRenderer } from 'react-test-renderer';
import { describe, expect, it } from 'vitest';
import type { ToolStore } from '@kitbag/core-plugin-api';

import {
  earRecord,
  startEarSession,
  answerEar,
  type SavedHistory,
} from './logic.ts';
import { register } from './register.tsx';
import { A3, fakeHost } from './screen/tuneByEar.test-helper.tsx';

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

async function launch() {
  const fakes = fakeHost();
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
