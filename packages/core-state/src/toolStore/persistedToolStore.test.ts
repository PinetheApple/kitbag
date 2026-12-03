import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { memoryToolData } from './memoryToolData.test-helper.ts';
import {
  createPersistedToolStore,
  TOOL_STORE_SAVE_DEBOUNCE_MS,
  type ScopedJson,
  type ScopedToolData,
} from './persistedToolStore.ts';
import {
  createToolStoreRegistry,
  type ToolStoreRegistry,
} from './toolStoreRegistry.ts';

interface Drone {
  readonly root: string;
  readonly level: number;
}

const KEY = 'settings';
const DEFAULTS: Drone = { root: 'A', level: 0.5 };

function open(
  data: ScopedToolData,
  onError = vi.fn(),
  registry: ToolStoreRegistry = createToolStoreRegistry(),
) {
  return createPersistedToolStore(DEFAULTS, {
    data,
    key: KEY,
    onError,
    registry,
  });
}

function gate() {
  let release: () => void = () => undefined;
  const opened = new Promise<void>((resolve) => {
    release = resolve;
  });
  return { opened, release };
}

function slowRead(data: ScopedToolData) {
  const { opened, release } = gate();
  const gatedData: ScopedToolData = {
    ...data,
    get: <T extends ScopedJson>(key: string): Promise<T | null> =>
      opened.then(() => data.get<T>(key)),
  };
  return { gatedData, release };
}

function slowSet(data: ScopedToolData) {
  const { opened, release } = gate();
  const writes = { started: 0, running: 0, mostAtOnce: 0 };
  const gatedData: ScopedToolData = {
    ...data,
    set: async (key, value) => {
      writes.started += 1;
      writes.running += 1;
      writes.mostAtOnce = Math.max(writes.mostAtOnce, writes.running);
      await opened;
      await data.set(key, value);
      writes.running -= 1;
    },
  };
  return { gatedData, release, writes };
}

function stored(rows: Map<string, string>): unknown {
  return JSON.parse(rows.get(KEY) ?? 'null');
}

async function hydrateFrom<S extends object>(defaults: S, saved: unknown) {
  const { data, rows } = memoryToolData();
  rows.set(KEY, JSON.stringify(saved));
  const store = createPersistedToolStore(defaults, {
    data,
    key: KEY,
    onError: vi.fn(),
    registry: createToolStoreRegistry(),
  });
  await store.hydrated;
  return store.getState();
}

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('createPersistedToolStore', () => {
  it('gives a new store over the same data the saved values', async () => {
    const { data } = memoryToolData();
    const first = open(data);
    await first.hydrated;
    first.setState({ root: 'D', level: 0.8 });
    await vi.advanceTimersByTimeAsync(TOOL_STORE_SAVE_DEBOUNCE_MS);

    const restarted = open(data);
    await restarted.hydrated;
    expect(restarted.getState()).toEqual({ root: 'D', level: 0.8 });
  });

  it('gives a field the saved data lacks its default', async () => {
    expect(await hydrateFrom(DEFAULTS, { root: 'E' })).toEqual({
      root: 'E',
      level: 0.5,
    });
  });

  it.each([['[1,2]'], ['7'], ['null'], ['"D"'], ['{not json']])(
    'starts from the defaults when the saved value is %s',
    async (text) => {
      const { data, rows } = memoryToolData();
      rows.set(KEY, text);
      const store = open(data);
      await store.hydrated;
      expect(store.getState()).toEqual(DEFAULTS);
    },
  );

  it('does not write back what it read', async () => {
    const { data, rows } = memoryToolData();
    rows.set(KEY, JSON.stringify({ root: 'E' }));
    const set = vi.spyOn(data, 'set');
    await open(data).hydrated;
    await vi.advanceTimersByTimeAsync(TOOL_STORE_SAVE_DEBOUNCE_MS);
    expect(set).not.toHaveBeenCalled();
  });

  it('saves once per quiet period, with the latest state', async () => {
    const { data, rows } = memoryToolData();
    const set = vi.spyOn(data, 'set');
    const store = open(data);
    await store.hydrated;
    store.setState({ level: 0.1 });
    await vi.advanceTimersByTimeAsync(TOOL_STORE_SAVE_DEBOUNCE_MS - 1);
    store.setState({ level: 0.2 });
    await vi.advanceTimersByTimeAsync(TOOL_STORE_SAVE_DEBOUNCE_MS - 1);
    expect(set).not.toHaveBeenCalled();
    store.setState({ root: 'G' });
    await vi.advanceTimersByTimeAsync(TOOL_STORE_SAVE_DEBOUNCE_MS);
    expect(set).toHaveBeenCalledTimes(1);
    expect(stored(rows)).toEqual({ root: 'G', level: 0.2 });
  });

  it('reports a debounced save that fails and keeps the state', async () => {
    const failure = new Error('full');
    const { data } = memoryToolData();
    const onError = vi.fn();
    const store = open(
      { ...data, set: () => Promise.reject(failure) },
      onError,
    );
    await store.hydrated;
    store.setState({ root: 'B' });
    await vi.advanceTimersByTimeAsync(TOOL_STORE_SAVE_DEBOUNCE_MS);
    expect(onError).toHaveBeenCalledWith(failure, 'save');
    expect(store.getState().root).toBe('B');
  });
});

describe('a read that fails', () => {
  it('starts from the defaults and reports the read once', async () => {
    const failure = new Error('closed');
    const { data } = memoryToolData();
    const onError = vi.fn();
    const store = open(
      { ...data, get: () => Promise.reject(failure) },
      onError,
    );
    await store.hydrated;
    expect(store.getState()).toEqual(DEFAULTS);
    expect(onError).toHaveBeenCalledExactlyOnceWith(failure, 'read');
  });

  it('never overwrites the data it could not read', async () => {
    const { data, rows } = memoryToolData();
    rows.set(KEY, JSON.stringify({ root: 'E' }));
    const onError = vi.fn();
    const store = open(
      { ...data, get: () => Promise.reject(new Error('closed')) },
      onError,
    );
    await store.hydrated;
    store.setState({ level: 0.1 });
    await vi.advanceTimersByTimeAsync(TOOL_STORE_SAVE_DEBOUNCE_MS);
    await store.flush();
    expect(stored(rows)).toEqual({ root: 'E' });
    expect(onError).toHaveBeenCalledOnce();
  });

  it('never writes when the data port throws on read', async () => {
    const { data, rows } = memoryToolData();
    rows.set(KEY, JSON.stringify({ root: 'E' }));
    const store = open({
      ...data,
      get: () => {
        throw new Error('no database');
      },
    });
    await store.hydrated;
    store.setState({ level: 0.1 });
    await vi.advanceTimersByTimeAsync(TOOL_STORE_SAVE_DEBOUNCE_MS);
    expect(stored(rows)).toEqual({ root: 'E' });
  });
});

describe('hydrating saved values', () => {
  it('keeps the default for a field saved with another type', async () => {
    expect(await hydrateFrom(DEFAULTS, { root: 5, level: 0.2 })).toEqual({
      root: 'A',
      level: 0.2,
    });
  });

  it('keeps the default for a number that was saved as null', async () => {
    const saved = { root: 'E', level: Number.NaN };
    expect(await hydrateFrom(DEFAULTS, saved)).toEqual({
      root: 'E',
      level: 0.5,
    });
  });

  it('drops a key the tool no longer has', async () => {
    expect(await hydrateFrom(DEFAULTS, { root: 'E', retired: true })).toEqual({
      root: 'E',
      level: 0.5,
    });
  });

  it('keeps an array or object field only over the same shape', async () => {
    const defaults = { voicing: ['root'], tone: { a: 0 } };
    expect(await hydrateFrom(defaults, { voicing: {}, tone: [] })).toEqual(
      defaults,
    );
  });

  it('fills a nested field the saved settings lack from the defaults', async () => {
    const defaults = { tone: { a: 0, b: 2 } };
    expect(await hydrateFrom(defaults, { tone: { a: 1, c: 3 } })).toEqual({
      tone: { a: 1, b: 2 },
    });
  });

  it('finishes hydrating when a subscriber throws', async () => {
    const failure = new Error('listener');
    const { data, rows } = memoryToolData();
    rows.set(KEY, JSON.stringify({ root: 'E' }));
    const onError = vi.fn();
    const store = open(data, onError);
    const unsubscribe = store.subscribe(() => {
      throw failure;
    });
    await store.hydrated;
    unsubscribe();
    expect(onError).toHaveBeenCalledWith(failure, 'read');
    store.setState({ level: 0.1 });
    await vi.advanceTimersByTimeAsync(TOOL_STORE_SAVE_DEBOUNCE_MS);
    expect(stored(rows)).toEqual({ root: 'E', level: 0.1 });
  });
});

describe('a change made before the read lands', () => {
  it('keeps the change over the saved value', async () => {
    const { data, rows } = memoryToolData();
    rows.set(KEY, JSON.stringify({ root: 'E', level: 0.9 }));
    const { gatedData, release } = slowRead(data);
    const store = open(gatedData);
    store.setState({ level: 0.3 });
    release();
    await store.hydrated;
    expect(store.getState()).toEqual({ root: 'E', level: 0.3 });
  });

  it('writes nothing before the read, then saves once after it', async () => {
    const { data, rows } = memoryToolData();
    rows.set(KEY, JSON.stringify({ root: 'E', level: 0.9 }));
    const { gatedData, release } = slowRead(data);
    const store = open(gatedData);
    store.setState({ level: 0.3 });
    await vi.advanceTimersByTimeAsync(TOOL_STORE_SAVE_DEBOUNCE_MS);
    expect(stored(rows)).toEqual({ root: 'E', level: 0.9 });
    release();
    await store.hydrated;
    await vi.advanceTimersByTimeAsync(TOOL_STORE_SAVE_DEBOUNCE_MS);
    expect(stored(rows)).toEqual({ root: 'E', level: 0.3 });
  });

  it('holds a flush until the read lands', async () => {
    const { data, rows } = memoryToolData();
    rows.set(KEY, JSON.stringify({ root: 'E', level: 0.9 }));
    const { gatedData, release } = slowRead(data);
    const store = open(gatedData);
    store.setState({ level: 0.3 });
    const flushed = store.flush();
    release();
    await flushed;
    expect(stored(rows)).toEqual({ root: 'E', level: 0.3 });
  });
});

describe('a save that is still writing', () => {
  it('queues the next save behind it and writes the latest state', async () => {
    const { data, rows } = memoryToolData();
    const { gatedData, release, writes } = slowSet(data);
    const store = open(gatedData);
    await store.hydrated;
    store.setState({ level: 0.1 });
    await vi.advanceTimersByTimeAsync(TOOL_STORE_SAVE_DEBOUNCE_MS);
    store.setState({ level: 0.2 });
    await vi.advanceTimersByTimeAsync(TOOL_STORE_SAVE_DEBOUNCE_MS);
    expect(writes.started).toBe(1);
    release();
    await store.flush();
    expect(writes).toMatchObject({ started: 2, mostAtOnce: 1 });
    expect(stored(rows)).toEqual({ root: 'A', level: 0.2 });
  });
});

describe('the store registry', () => {
  it('flushes every pending save, reporting a failure without rejecting', async () => {
    const registry = createToolStoreRegistry();
    const { data, rows } = memoryToolData();
    const failure = new Error('full');
    const onError = vi.fn();
    const saving = open(data, vi.fn(), registry);
    const failing = open(
      { ...data, set: () => Promise.reject(failure) },
      onError,
      registry,
    );
    await Promise.all([saving.hydrated, failing.hydrated]);
    saving.setState({ root: 'D' });
    failing.setState({ root: 'F' });
    await registry.flush();
    expect(stored(rows)).toEqual({ root: 'D', level: 0.5 });
    expect(onError).toHaveBeenCalledWith(failure, 'save');
  });

  it('re-reads restored data and drops a save queued before it', async () => {
    const registry = createToolStoreRegistry();
    const { data, rows } = memoryToolData();
    const store = open(data, vi.fn(), registry);
    await store.hydrated;
    store.setState({ root: 'stale' });
    rows.set(KEY, JSON.stringify({ root: 'R' }));
    await registry.rehydrate();
    await vi.advanceTimersByTimeAsync(TOOL_STORE_SAVE_DEBOUNCE_MS);
    expect(store.getState()).toEqual({ root: 'R', level: 0.5 });
    expect(stored(rows)).toEqual({ root: 'R' });
  });
});
