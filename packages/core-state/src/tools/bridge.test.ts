import { KB_TOOL_REJECTION, type ToolCatalogue } from '@kitbag/core-native';
import { describe, expect, it, vi } from 'vitest';

import type { ToolUseHistory } from './absent.ts';
import {
  createToolBridgeStore,
  NO_BRIDGE_CARDS,
  type BridgeCards,
  type BridgeLaunch,
  type ToolBridgeRuntime,
} from './bridge.ts';
import { BUILT, catalogue, tool } from './catalogue.test-helper.ts';

const TUNER = 'tuner-tool';
const SONGS = 'songs-tool';
const OTHER = 'drone';

function removed(toolId: string) {
  return { ...tool(toolId), highWaterVersion: '1.0.0' };
}

function history(off: readonly string[] = []): ToolUseHistory {
  return {
    storedSwitch: (toolId) => (off.includes(toolId) ? false : undefined),
    builtBeforeTracking: [TUNER, SONGS, OTHER],
    data: {},
  };
}

function launch(
  tools: ToolCatalogue,
  overrides: Partial<BridgeLaunch> = {},
): BridgeLaunch {
  return {
    bridged: [TUNER, SONGS],
    upgrading: true,
    catalogue: tools,
    builtIds: BUILT,
    history: history(),
    ...overrides,
  };
}

function setUp(
  done: readonly string[] = [],
  cards: BridgeCards = NO_BRIDGE_CARDS,
) {
  const marks = new Set(done);
  const saved: BridgeCards[] = [];
  const installBundled = vi
    .fn<ToolBridgeRuntime['installBundled']>()
    .mockResolvedValue(null);
  const store = createToolBridgeStore({
    persistence: {
      isDone: (toolId) => marks.has(toolId),
      markDone: (toolId) => {
        marks.add(toolId);
      },
      loadCards: () => cards,
      saveCards: (next) => {
        saved.push(next);
      },
    },
    installBundled,
  });
  return { store, marks, saved, installBundled };
}

const ABSENT = catalogue([tool(TUNER), tool(SONGS), tool(OTHER)]);

describe('tool bridge', () => {
  it('installs each bridged tool the user had from the bundled copy and queues one notice naming them', async () => {
    const { store, marks, installBundled } = setUp();

    await expect(store.getState().run(launch(ABSENT))).resolves.toBe(true);

    expect(installBundled.mock.calls).toEqual([[TUNER], [SONGS]]);
    expect([...marks]).toEqual([TUNER, SONGS]);
    expect(store.getState().cards).toEqual({
      ...NO_BRIDGE_CARDS,
      notice: [TUNER, SONGS],
    });
  });

  it('leaves out a tool switched off, one not bridged and one already on the phone', async () => {
    const { store, installBundled, marks } = setUp();
    const tools = catalogue([tool(TUNER), tool(SONGS, '1.0.0'), tool(OTHER)]);

    await store.getState().run(launch(tools, { history: history([TUNER]) }));

    expect(installBundled).not.toHaveBeenCalled();
    expect([...marks]).toEqual([SONGS]);
  });

  it('never reinstalls a tool removed after it was installed', async () => {
    const { store, installBundled } = setUp([TUNER]);

    await store
      .getState()
      .run(launch(catalogue([removed(TUNER), tool(SONGS, '1.0.0')])));

    expect(installBundled).not.toHaveBeenCalled();
  });

  it('retries a failed install on the next launch, high-water mark or not, and shows the fallback card meanwhile', async () => {
    const first = setUp();
    first.installBundled.mockResolvedValue(KB_TOOL_REJECTION.notBundled);

    await expect(first.store.getState().run(launch(ABSENT))).resolves.toBe(
      false,
    );
    expect([...first.marks]).toEqual([]);
    expect(first.store.getState().cards.fallback).toEqual([TUNER, SONGS]);

    const next = setUp([], first.store.getState().cards);
    await next.store
      .getState()
      .run(launch(catalogue([removed(TUNER), removed(SONGS)])));

    expect(next.installBundled.mock.calls).toEqual([[TUNER], [SONGS]]);
    expect(next.store.getState().cards).toEqual({
      ...NO_BRIDGE_CARDS,
      notice: [TUNER, SONGS],
    });
  });

  it('counts a thrown install as a failure and goes on to the next tool', async () => {
    const { store, installBundled } = setUp();
    installBundled.mockRejectedValueOnce(new Error('module gone'));

    await store.getState().run(launch(ABSENT));

    expect(store.getState().cards).toMatchObject({
      notice: [SONGS],
      fallback: [TUNER],
    });
  });

  it('bridges nothing on a fresh install and marks every bridged tool done', async () => {
    const { store, installBundled, marks } = setUp();

    await store.getState().run(launch(ABSENT, { upgrading: false }));

    expect(installBundled).not.toHaveBeenCalled();
    expect([...marks]).toEqual([TUNER, SONGS]);
  });

  it('marks a bridged tool done once it is seen on the phone, whoever installed it, and drops it from the fallback card', () => {
    const cards = { ...NO_BRIDGE_CARDS, fallback: [TUNER, SONGS] };
    const { store, marks, saved } = setUp([], cards);

    store
      .getState()
      .settle([TUNER, SONGS], catalogue([tool(TUNER, '1.0.0'), tool(SONGS)]));

    expect([...marks]).toEqual([TUNER]);
    expect(saved.at(-1)?.fallback).toEqual([SONGS]);
  });

  it('keeps a dismissed fallback card closed when the retry fails again', async () => {
    const cards = { ...NO_BRIDGE_CARDS, fallback: [TUNER] };
    const { store, installBundled } = setUp([SONGS], cards);
    installBundled.mockResolvedValue(KB_TOOL_REJECTION.io);

    store.getState().dismissFallback();
    await store.getState().run(launch(ABSENT));

    expect(installBundled).toHaveBeenCalledWith(TUNER);
    expect(store.getState().cards).toEqual({
      ...NO_BRIDGE_CARDS,
      dismissed: [TUNER],
    });
  });

  it('clears the notice once acknowledged and saves it', () => {
    const cards = { ...NO_BRIDGE_CARDS, notice: [TUNER] };
    const { store, saved } = setUp([], cards);

    store.getState().acknowledgeNotice();

    expect(saved).toEqual([NO_BRIDGE_CARDS]);
  });
});
