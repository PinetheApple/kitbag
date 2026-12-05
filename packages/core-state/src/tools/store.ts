import { persistedStore } from '../persistedStore.ts';

export interface ToolsPersistence {
  readonly load: () => readonly string[];
  readonly loadFor: (toolIds: readonly string[]) => readonly string[];
  readonly save: (off: readonly string[]) => void;
  readonly storedSwitch?: (toolId: string) => boolean | undefined;
  readonly freshInstall?: () => boolean;
}

export interface ToolsStore {
  readonly off: readonly string[];
  readonly setOff: (off: readonly string[]) => void;
  readonly loadSwitches: (toolIds: readonly string[]) => void;
  readonly storedSwitch: (toolId: string) => boolean | undefined;
  readonly freshInstall: boolean;
}

const tools = persistedStore<ToolsPersistence, ToolsStore>(
  'Tools',
  { load: () => [], loadFor: () => [], save: () => undefined },
  (persistence, commit, { getState, setState }) => {
    const loaded = new Set<string>();
    return {
      off: persistence.load(),
      freshInstall: persistence.freshInstall?.() ?? false,
      storedSwitch: (toolId) => persistence.storedSwitch?.(toolId),
      setOff: (off) => {
        const before = getState().off;
        for (const toolId of [...before, ...off])
          if (before.includes(toolId) !== off.includes(toolId))
            loaded.add(toolId);
        commit('off', off, persistence.save);
      },
      loadSwitches: (toolIds) => {
        const fresh = toolIds.filter((toolId) => !loaded.has(toolId));
        if (fresh.length === 0) return;
        for (const toolId of fresh) loaded.add(toolId);
        const { off } = getState();
        const storedOff = persistence
          .loadFor(fresh)
          .filter((toolId) => !off.includes(toolId));
        if (storedOff.length > 0) setState({ off: [...off, ...storedOff] });
      },
    };
  },
);

export const createToolSwitchesStore = tools.create;
export const configureToolsPersistence = tools.configure;
export const getToolsStore = tools.get;
