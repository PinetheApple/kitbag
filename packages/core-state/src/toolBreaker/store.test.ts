import { describe, expect, it, vi } from 'vitest';

import {
  createToolBreakerStore,
  TOOL_STRIKES_TO_STOP,
  type ToolBreakerRuntime,
} from './store.ts';

const ID = 'drone';
const OTHER = 'chords';
const NO_START = { diedLoading: [], stopped: [] };

function breaker(
  start: { diedLoading: string[]; stopped: string[] } = NO_START,
  forgetDeaths: ToolBreakerRuntime['forgetDeaths'] = () => undefined,
) {
  return createToolBreakerStore({
    startState: () => Promise.resolve(start),
    forgetDeaths,
  });
}

function settle(): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, 0);
  });
}

function strikeTimes(store: ReturnType<typeof breaker>, times: number) {
  for (let i = 0; i < times; i += 1) store.getState().strike(ID);
}

describe('the crash-loop breaker', () => {
  it('keeps a tool after one load crash', () => {
    const store = breaker();
    strikeTimes(store, 1);
    expect(store.getState().stopped).toEqual([]);
  });

  it('stops a tool on its second load crash', () => {
    const store = breaker();
    strikeTimes(store, TOOL_STRIKES_TO_STOP);
    expect(store.getState().stopped).toEqual([ID]);
  });

  it('counts load crashes per tool', () => {
    const store = breaker();
    store.getState().strike(ID);
    store.getState().strike(OTHER);
    expect(store.getState().stopped).toEqual([]);
  });

  it('starts counting again after a reset', () => {
    const store = breaker();
    strikeTimes(store, 1);
    store.getState().reset(ID);
    strikeTimes(store, 1);
    expect(store.getState().stopped).toEqual([]);
  });

  it('gives a stopped tool another try when reset', () => {
    const store = breaker();
    strikeTimes(store, TOOL_STRIKES_TO_STOP);
    store.getState().reset(ID);
    expect(store.getState().stopped).toEqual([]);
  });

  it('stops a tool native found dead while loading twice in a row', async () => {
    const store = breaker({ diedLoading: [ID], stopped: [ID] });
    await settle();
    expect(store.getState().stopped).toEqual([ID]);
  });

  it('keeps a tool that died loading once, and never resumes it', async () => {
    const store = breaker({ diedLoading: [ID], stopped: [] });
    await settle();
    expect(store.getState().stopped).toEqual([]);
    expect(store.getState().diedLoading).toEqual([ID]);
    strikeTimes(store, 1);
    expect(store.getState().stopped).toEqual([]);
  });

  it("forgets the tool's native deaths on reset", async () => {
    const forget = vi.fn();
    const store = breaker({ diedLoading: [ID], stopped: [ID] }, forget);
    await settle();
    store.getState().reset(ID);
    expect(forget).toHaveBeenCalledExactlyOnceWith(ID);
    expect(store.getState()).toMatchObject({ stopped: [], diedLoading: [] });
  });

  it('clears load crashes on restart', () => {
    const before = breaker();
    strikeTimes(before, TOOL_STRIKES_TO_STOP);
    expect(breaker().getState().stopped).toEqual([]);
  });

  it('starts with nothing stopped when native cannot be read', async () => {
    const store = createToolBreakerStore({
      startState: () => Promise.reject(new Error('no module')),
      forgetDeaths: () => undefined,
    });
    await settle();
    expect(store.getState().stopped).toEqual([]);
  });

  it('survives a native read that throws before returning a promise', () => {
    const store = createToolBreakerStore({
      startState: () => {
        throw new Error('no module');
      },
      forgetDeaths: () => undefined,
    });
    expect(store.getState().stopped).toEqual([]);
  });
});
