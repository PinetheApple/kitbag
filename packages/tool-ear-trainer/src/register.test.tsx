/* eslint-disable @typescript-eslint/no-deprecated */
import { act } from 'react';
import { create, type ReactTestRenderer } from 'react-test-renderer';
import { describe, expect, it } from 'vitest';

import { record } from './logic/history.test-helper.ts';
import { register } from './register.tsx';
import { fakeHost } from './screen/earTrainer.test-helper.tsx';

(
  globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const EARLIEST = 1;
const EARLIER = 2;
const LATEST = 3;

function Read({ use }: { readonly use: () => string }) {
  return <>{use()}</>;
}

describe('the Home subtext', () => {
  it('shows the summary until a session is saved, then the last key and score', () => {
    const fakes = fakeHost(true);
    const plugin = register(fakes.host);
    let renderer: ReactTestRenderer | undefined;
    act(() => {
      renderer = create(<Read use={plugin.useHomeSubtext} />);
    });
    const shown = () => renderer?.toJSON();
    expect(shown()).toBe('Name notes and chords by degree');
    const [store] = fakes.stores.made;
    if (store === undefined) throw new Error('no store');
    act(() => {
      store.setState({
        history: [
          record('earlier', EARLIER, { key: { tonic: 'D', mode: 'minor' } }),
          record('latest', LATEST),
          record('earliest', EARLIEST, { key: { tonic: 'D', mode: 'minor' } }),
        ],
      });
    });
    expect(shown()).toBe('A major · 90% last time');
  });
});
