import { KB_TOOL_DOWNLOADS, KB_TOOL_STATUS_CHECK } from '@kitbag/core-native';
import { describe, expect, it, vi } from 'vitest';

import {
  createToolUpdateCheckStore,
  UPDATE_CHECK,
  type ToolUpdateCheckRuntime,
} from './store.ts';

function settle(): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, 0);
  });
}

function runtime(
  downloads: KB_TOOL_DOWNLOADS = KB_TOOL_DOWNLOADS.on,
  outcome: KB_TOOL_STATUS_CHECK = KB_TOOL_STATUS_CHECK.unchanged,
) {
  return {
    downloads: vi.fn(() => Promise.resolve(downloads)),
    checkStatus: vi.fn(() => Promise.resolve(outcome)),
    afterAccepted: vi.fn(() => Promise.resolve()),
  } satisfies ToolUpdateCheckRuntime;
}

async function focusedOnce(deps: ToolUpdateCheckRuntime) {
  const store = createToolUpdateCheckStore(deps);
  store.getState().checkOnFocus();
  await settle();
  return store.getState().check;
}

describe('the tool update check', () => {
  it('checks nothing until the screen is focused', async () => {
    const deps = runtime();
    createToolUpdateCheckStore(deps);
    await settle();

    expect(deps.downloads).not.toHaveBeenCalled();
    expect(deps.checkStatus).not.toHaveBeenCalled();
  });

  it.each([KB_TOOL_DOWNLOADS.off, KB_TOOL_DOWNLOADS.unasked])(
    'checks nothing and shows no line with downloads %s',
    async (downloads) => {
      const deps = runtime(downloads);

      expect(await focusedOnce(deps)).toBe(UPDATE_CHECK.none);
      expect(deps.checkStatus).not.toHaveBeenCalled();
    },
  );

  it('checks exactly once for a focus, even when focus fires again while it runs', async () => {
    const deps = runtime();
    const store = createToolUpdateCheckStore(deps);

    store.getState().checkOnFocus();
    store.getState().checkOnFocus();
    await settle();

    expect(deps.checkStatus).toHaveBeenCalledOnce();
  });

  it('checks again each time the screen opens after a check ended', async () => {
    const deps = runtime();
    const store = createToolUpdateCheckStore(deps);

    store.getState().checkOnFocus();
    await settle();
    store.getState().checkOnFocus();
    await settle();

    expect(deps.checkStatus).toHaveBeenCalledTimes(2);
  });

  it('shows checking while native works', async () => {
    let answer: (outcome: KB_TOOL_STATUS_CHECK) => void = () => undefined;
    const deps = {
      ...runtime(),
      checkStatus: () =>
        new Promise<KB_TOOL_STATUS_CHECK>((resolve) => {
          answer = resolve;
        }),
    };
    const store = createToolUpdateCheckStore(deps);

    store.getState().checkOnFocus();
    await settle();
    expect(store.getState().check).toBe(UPDATE_CHECK.checking);

    answer(KB_TOOL_STATUS_CHECK.offline);
    await settle();
    expect(store.getState().check).toBe(UPDATE_CHECK.offline);
  });

  it.each([
    [KB_TOOL_STATUS_CHECK.accepted, UPDATE_CHECK.upToDate],
    [KB_TOOL_STATUS_CHECK.unchanged, UPDATE_CHECK.upToDate],
    [KB_TOOL_STATUS_CHECK.offline, UPDATE_CHECK.offline],
    [KB_TOOL_STATUS_CHECK.rejected, UPDATE_CHECK.rejected],
  ])('shows %s as %s', async (outcome, shown) => {
    expect(await focusedOnce(runtime(KB_TOOL_DOWNLOADS.on, outcome))).toBe(
      shown,
    );
  });

  it('re-reads the catalogue only after an accepted status', async () => {
    const accepted = runtime(
      KB_TOOL_DOWNLOADS.on,
      KB_TOOL_STATUS_CHECK.accepted,
    );
    const unchanged = runtime();

    await focusedOnce(accepted);
    await focusedOnce(unchanged);

    expect(accepted.afterAccepted).toHaveBeenCalledOnce();
    expect(unchanged.afterAccepted).not.toHaveBeenCalled();
  });

  it('shows no line when native fails the check outright', async () => {
    const deps = {
      ...runtime(),
      checkStatus: () => Promise.reject(new Error('E_TOOL_DOWNLOADS_OFF')),
    };

    expect(await focusedOnce(deps)).toBe(UPDATE_CHECK.none);
  });

  it('keeps the shown result and warns when the catalogue re-read fails', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const failure = new Error('catalogue unreadable');
    const deps = {
      ...runtime(KB_TOOL_DOWNLOADS.on, KB_TOOL_STATUS_CHECK.accepted),
      afterAccepted: () => Promise.reject(failure),
    };

    expect(await focusedOnce(deps)).toBe(UPDATE_CHECK.upToDate);
    expect(warn).toHaveBeenCalledWith(expect.any(String), failure);
    warn.mockRestore();
  });

  it('drops the last result as soon as the screen is focused again', async () => {
    let answer: (outcome: KB_TOOL_STATUS_CHECK) => void = () => undefined;
    const deps = {
      ...runtime(),
      checkStatus: vi
        .fn<() => Promise<KB_TOOL_STATUS_CHECK>>()
        .mockResolvedValueOnce(KB_TOOL_STATUS_CHECK.unchanged)
        .mockImplementationOnce(
          () =>
            new Promise((resolve) => {
              answer = resolve;
            }),
        ),
    };
    const store = createToolUpdateCheckStore(deps);
    store.getState().checkOnFocus();
    await settle();
    expect(store.getState().check).toBe(UPDATE_CHECK.upToDate);

    store.getState().checkOnFocus();

    expect(store.getState().check).toBe(UPDATE_CHECK.checking);
    await settle();
    expect(deps.checkStatus).toHaveBeenCalledTimes(2);
    answer(KB_TOOL_STATUS_CHECK.offline);
    await settle();
    expect(store.getState().check).toBe(UPDATE_CHECK.offline);
  });
});
