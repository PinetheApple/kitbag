import type { ToolStore } from '@kitbag/core-plugin-api';

import { debounce } from '../debounce.ts';
import { createToolStore } from './createToolStore.ts';
import { hydratedFields, withoutKeys } from './hydratedFields.ts';
import {
  toolStoreRegistry,
  type ToolStoreRegistry,
} from './toolStoreRegistry.ts';

export const TOOL_STORE_SAVE_DEBOUNCE_MS = 300;

export type ScopedJson =
  | null
  | boolean
  | number
  | string
  | readonly ScopedJson[]
  | { readonly [key: string]: ScopedJson };

export interface ScopedToolData {
  get<T extends ScopedJson>(key: string): Promise<T | null>;
  set(key: string, value: ScopedJson): Promise<void>;
  remove(key: string): Promise<void>;
}

export type ToolDataOperation = 'read' | 'save';

export interface PersistedToolStore<S> extends ToolStore<S> {
  readonly hydrated: Promise<void>;
  readonly flush: () => Promise<void>;
}

export interface ToolStorePersistence {
  readonly data: ScopedToolData;
  readonly key: string;
  readonly onError: (error: unknown, operation: ToolDataOperation) => void;
  readonly registry?: ToolStoreRegistry;
}

type SavePhase = 'reading' | 'hydrating' | 'saving' | 'readFailed';

interface Saver {
  readonly schedule: () => void;
  readonly flush: () => Promise<void>;
  readonly drop: () => Promise<void>;
}

interface Binding<S extends object> {
  readonly store: ToolStore<S>;
  readonly initial: S;
  readonly persistence: ToolStorePersistence;
  readonly saver: Saver;
  readonly touched: Set<string>;
  phase: SavePhase;
}

const ignore = () => undefined;

function changedKeys(next: object, previous: object): string[] {
  return Object.keys(next).filter(
    (key) => !Object.is(Reflect.get(next, key), Reflect.get(previous, key)),
  );
}

function createSaver(
  save: () => Promise<void>,
  onError: ToolStorePersistence['onError'],
): Saver {
  let inFlight: Promise<void> = Promise.resolve();
  const saveAfterInFlight = () => {
    inFlight = inFlight.catch(ignore).then(save);
    inFlight.catch((error: unknown) => {
      onError(error, 'save');
    });
    return inFlight;
  };
  const write = debounce(saveAfterInFlight, TOOL_STORE_SAVE_DEBOUNCE_MS);
  return {
    schedule: () => {
      write();
    },
    flush: () => write.flush() ?? inFlight.catch(ignore),
    drop: () => {
      write.cancel();
      return inFlight.catch(ignore);
    },
  };
}

function watchChanges<S extends object>(binding: Binding<S>): void {
  binding.store.subscribe((next, previous) => {
    if (binding.phase === 'saving') binding.saver.schedule();
    else if (binding.phase === 'reading')
      for (const key of changedKeys(next, previous)) binding.touched.add(key);
  });
}

function hydrateFrom<S extends object>(
  binding: Binding<S>,
  stored: unknown,
): void {
  const { store, initial, touched, saver } = binding;
  binding.phase = 'hydrating';
  try {
    store.setState(
      withoutKeys(hydratedFields(initial, stored), touched) as Partial<S>,
    );
  } finally {
    binding.phase = 'saving';
    if (touched.size > 0) saver.schedule();
  }
}

async function readInto<S extends object>(binding: Binding<S>): Promise<void> {
  const { data, key, onError } = binding.persistence;
  binding.phase = 'reading';
  binding.touched.clear();
  let stored: unknown;
  try {
    stored = await data.get(key);
  } catch (error) {
    binding.phase = 'readFailed';
    onError(error, 'read');
    return;
  }
  hydrateFrom(binding, stored);
}

function bind<S extends object>(
  initial: S,
  persistence: ToolStorePersistence,
): Binding<S> {
  const { data, key, onError } = persistence;
  const store = createToolStore(initial);
  const saver = createSaver(
    () => data.set(key, store.getState() as ScopedJson),
    onError,
  );
  return {
    store,
    initial,
    persistence,
    saver,
    touched: new Set(),
    phase: 'reading',
  };
}

export function createPersistedToolStore<S extends object>(
  initial: S,
  persistence: ToolStorePersistence,
): PersistedToolStore<S> {
  const { onError, registry = toolStoreRegistry } = persistence;
  const binding = bind(initial, persistence);
  const { store, saver } = binding;
  watchChanges(binding);
  const reportRead = (error: unknown) => {
    onError(error, 'read');
  };
  const hydrated = readInto(binding).catch(reportRead);
  const flush = () => hydrated.then(saver.flush);
  registry.add({
    flush: () => flush().catch(ignore),
    rehydrate: () =>
      hydrated
        .then(saver.drop)
        .then(() => readInto(binding))
        .catch(reportRead),
  });
  return Object.assign(store, { hydrated, flush });
}
