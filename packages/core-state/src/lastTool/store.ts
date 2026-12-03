// Which tool the user last opened, for Home's Continue card (SPEC §12.4). The
// id is opaque here: Home checks it against its own roster before trusting it.

import { persistedStore } from '../persistedStore.ts';

export interface LastToolTile {
  readonly name: string;
  readonly icon: string;
  readonly route: string;
  readonly summary?: string;
}

export interface LastToolPersistence {
  readonly load: () => string | undefined;
  readonly save: (toolId: string) => void;
  readonly loadTile: (toolId: string) => LastToolTile | undefined;
  readonly saveTile: (toolId: string, tile: LastToolTile) => void;
}

export interface LastToolStore {
  readonly toolId: string | undefined;
  readonly tile: LastToolTile | undefined;
  readonly markUsed: (toolId: string, tile?: LastToolTile) => void;
}

function sameTile(
  a: LastToolTile | undefined,
  b: LastToolTile | undefined,
): boolean {
  if (a === undefined || b === undefined) return a === b;
  return (
    a.name === b.name &&
    a.icon === b.icon &&
    a.route === b.route &&
    a.summary === b.summary
  );
}

const lastTool = persistedStore<LastToolPersistence, LastToolStore>(
  'Last-tool',
  {
    load: () => undefined,
    save: () => undefined,
    loadTile: () => undefined,
    saveTile: () => undefined,
  },
  (persistence, commit, { getState, setState }) => {
    const toolId = persistence.load();
    return {
      toolId,
      tile: toolId === undefined ? undefined : persistence.loadTile(toolId),
      markUsed: (usedId, tile) => {
        commit('toolId', usedId, persistence.save);
        if (sameTile(getState().tile, tile)) return;
        setState({ tile });
        if (tile !== undefined) persistence.saveTile(usedId, tile);
      },
    };
  },
);

export const createLastToolStore = lastTool.create;
/** Install the platform's storage. Call once, before Home first renders. */
export const configureLastToolPersistence = lastTool.configure;
export const getLastToolStore = lastTool.get;
