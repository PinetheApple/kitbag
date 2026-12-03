import type { ToolStartState } from '@kitbag/core-native';
import { describe, expect, it, vi } from 'vitest';

import { createToolBreakerStore, type ToolBreakerRuntime } from './store.ts';

const ID = 'drone';
const OTHER = 'chords';
const NO_START: ToolStartState = { diedLoading: [], stopped: [] };

function breaker(
  start: ToolBreakerRuntime['startState'] = () => Promise.resolve(NO_START),
  forgetDeaths: ToolBreakerRuntime['forgetDeaths'] = () => undefined,
) {
  return createToolBreakerStore({ startState: start, forgetDeaths });
}

function startingWith(diedLoading: string[], stopped: string[]) {
  return breaker(() => Promise.resolve({ diedLoading, stopped }));
}

function settle(): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, 0);
  });
}

describe('the crash-loop breaker', () => {
  it('stops a tool on its first crash while loading', () => {
    const store = breaker();
    store.getState().loadCrashed(ID);
    expect(store.getState().stopped).toEqual([ID]);
  });

  it('gives a stopped tool another try when reset', () => {
    const store = breaker();
    store.getState().loadCrashed(ID);
    store.getState().reset(ID);
    expect(store.getState().stopped).toEqual([]);
  });

  it('stops a tool native found dead while loading twice in a row', async () => {
    const store = startingWith([ID], [ID]);
    await settle();
    expect(store.getState().stopped).toEqual([ID]);
  });

  it('keeps a tool that died loading once, and never resumes it', async () => {
    const store = startingWith([ID], []);
    await settle();
    expect(store.getState().stopped).toEqual([]);
    expect(store.getState().diedLoading).toEqual([ID]);
  });

  it("forgets the tool's native deaths on reset", async () => {
    const forget = vi.fn();
    const store = breaker(
      () => Promise.resolve({ diedLoading: [ID], stopped: [ID] }),
      forget,
    );
    await settle();
    store.getState().reset(ID);
    expect(forget).toHaveBeenCalledExactlyOnceWith(ID);
    expect(store.getState()).toMatchObject({ stopped: [], diedLoading: [] });
  });

  it('keeps a reset made before native answers when the answer arrives', async () => {
    let answer: (start: ToolStartState) => void = () => undefined;
    const store = breaker(
      () =>
        new Promise((resolve) => {
          answer = resolve;
        }),
    );
    await settle();
    store.getState().reset(ID);

    answer({ diedLoading: [ID, OTHER], stopped: [ID, OTHER] });
    await settle();

    expect(store.getState()).toMatchObject({
      stopped: [OTHER],
      diedLoading: [OTHER],
    });
  });

  it('starts with nothing stopped when native cannot be read', async () => {
    const store = breaker(() => Promise.reject(new Error('no module')));
    await settle();
    expect(store.getState().stopped).toEqual([]);
    expect(store.getState().loaded).toBe(true);
  });

  it('is loaded only once native has answered', async () => {
    let answer: (start: ToolStartState) => void = () => undefined;
    const store = breaker(
      () =>
        new Promise((resolve) => {
          answer = resolve;
        }),
    );
    await settle();
    expect(store.getState().loaded).toBe(false);

    answer({ diedLoading: [], stopped: [ID] });
    await settle();

    expect(store.getState()).toMatchObject({ loaded: true, stopped: [ID] });
  });

  it('survives a native read that throws before returning a promise', () => {
    const store = breaker(() => {
      throw new Error('no module');
    });
    expect(store.getState().stopped).toEqual([]);
  });
});
