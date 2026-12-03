export interface RegisteredToolStore {
  readonly flush: () => Promise<void>;
  readonly rehydrate: () => Promise<void>;
}

export interface ToolStoreRegistry {
  readonly add: (store: RegisteredToolStore) => void;
  readonly flush: () => Promise<void>;
  readonly rehydrate: () => Promise<void>;
}

export function createToolStoreRegistry(): ToolStoreRegistry {
  const stores = new Set<RegisteredToolStore>();
  const forEach = async (
    run: (store: RegisteredToolStore) => Promise<void>,
  ): Promise<void> => {
    await Promise.all([...stores].map(run));
  };
  return {
    add: (store) => {
      stores.add(store);
    },
    flush: () => forEach((store) => store.flush()),
    rehydrate: () => forEach((store) => store.rehydrate()),
  };
}

export const toolStoreRegistry = createToolStoreRegistry();

export function flushToolStores(): Promise<void> {
  return toolStoreRegistry.flush();
}

export function rehydrateToolStores(): Promise<void> {
  return toolStoreRegistry.rehydrate();
}
