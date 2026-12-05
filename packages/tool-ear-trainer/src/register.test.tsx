/* eslint-disable @typescript-eslint/no-deprecated */
import { act } from 'react';
import { create, type ReactTestRenderer } from 'react-test-renderer';
import { describe, expect, it } from 'vitest';

import { flushToolStores } from '@kitbag/core-state/src/toolStore/toolStoreRegistry.ts';

import { INITIAL_STATE } from './context.ts';
import { record } from './logic/history.test-helper.ts';
import { OPEN_SESSION } from './logic/settings.ts';
import { register, TRAINER_STORE_OPTIONS } from './register.tsx';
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
    const [store] = fakes.stores.made();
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

function storeOf(fakes: ReturnType<typeof fakeHost>) {
  const [store] = fakes.stores.made();
  if (store === undefined) throw new Error('no store');
  return store;
}

describe('the trainer data', () => {
  const settings = {
    ...INITIAL_STATE.settings,
    key: { tonic: 'D', mode: 'minor' },
    labels: 'solfege',
    length: OPEN_SESSION,
  } as const;
  const history = [record('kept', LATEST)];

  async function added(saved?: Map<string, string>) {
    const fakes = fakeHost(true, saved);
    register(fakes.host);
    const store = storeOf(fakes);
    await store.hydrated;
    return { store, saved: fakes.stores.saved, errors: fakes.stores.errors };
  }

  it('keeps settings and history when the tool is added again over its data', async () => {
    const first = await added();
    first.store.setState({ settings, history });
    await flushToolStores();
    const again = await added(first.saved);
    expect(again.store.getState()).toEqual({ settings, history });
    expect([...first.errors, ...again.errors]).toEqual([]);
  });

  it('saves only settings and history', async () => {
    const { store, saved } = await added();
    store.setState({ history });
    await flushToolStores();
    const rows = [...saved.values()].map((row) => JSON.parse(row) as object);
    expect(rows.map((row) => Object.keys(row).sort())).toEqual([
      ['history', 'settings'],
    ]);
  });

  it('keeps an open session length', async () => {
    const first = await added();
    first.store.setState({ settings });
    await flushToolStores();
    const again = await added(first.saved);
    expect(again.store.getState().settings.length).toBe(OPEN_SESSION);
  });

  it('fills a setting the saved data lacks with its default', async () => {
    const withoutIntro = Object.fromEntries(
      Object.entries(settings).filter(([field]) => field !== 'intro'),
    );
    const saved = new Map([
      [
        TRAINER_STORE_OPTIONS.persist.key,
        JSON.stringify({ settings: withoutIntro, history }),
      ],
    ]);
    const { store } = await added(saved);
    expect(store.getState().settings).toEqual({
      ...withoutIntro,
      intro: INITIAL_STATE.settings.intro,
    });
  });
});
