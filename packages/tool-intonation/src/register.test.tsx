/* eslint-disable @typescript-eslint/no-deprecated */
import { act } from 'react';
import { create, type ReactTestRenderer } from 'react-test-renderer';
import { describe, expect, it } from 'vitest';

import type { IntonationState } from './context.ts';
import { earRecord, startEarSession, answerEar } from './logic.ts';
import { register } from './register.tsx';
import { A3, fakeHost } from './screen/tuneByEar.test-helper.tsx';

(
  globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const FIFTH = 7;
const STARTED_AT = 1;

function Read({ use }: { readonly use: () => string }) {
  return <>{use()}</>;
}

describe('the Home subtext', () => {
  it('shows the summary until a session is saved, then the last target', () => {
    const fakes = fakeHost();
    const plugin = register(fakes.host);
    let renderer: ReactTestRenderer | undefined;
    act(() => {
      renderer = create(<Read use={plugin.useHomeSubtext} />);
    });
    const shown = () => renderer?.toJSON();
    expect(shown()).toBe('Hold notes in tune over the drone');
    const record = earRecord(answerEar(startEarSession(), 0), {
      id: String(STARTED_AT),
      startedAtMs: STARTED_AT,
      target: { rootMidi: A3, intervalIndex: FIFTH },
    });
    const [store] = fakes.stores;
    if (record === null || store === undefined) throw new Error('no record');
    act(() => {
      store.setState((s: IntonationState) => ({
        history: [record, ...s.history],
      }));
    });
    expect(shown()).toBe('5th above A3 · best ±15 ¢');
  });
});
