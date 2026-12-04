import { persistedStore } from '../persistedStore.ts';

export type ToolSubtexts = Readonly<Record<string, string>>;

export interface ToolSubtextPersistence {
  readonly load: () => ToolSubtexts;
  readonly save: (subtexts: ToolSubtexts) => void;
}

export interface ToolSubtextStore {
  readonly subtexts: ToolSubtexts;
  readonly remember: (toolId: string, subtext: string) => void;
  readonly forget: (toolId: string) => void;
  readonly forgetAll: () => void;
}

const NONE: ToolSubtexts = {};

const toolSubtexts = persistedStore<ToolSubtextPersistence, ToolSubtextStore>(
  'Tool subtext',
  { load: () => NONE, save: () => undefined },
  (persistence, commit, { getState }) => {
    const save = (subtexts: ToolSubtexts) => {
      commit('subtexts', subtexts, persistence.save);
    };
    return {
      subtexts: persistence.load(),
      remember: (toolId, subtext) => {
        const { subtexts } = getState();
        if (subtexts[toolId] !== subtext)
          save({ ...subtexts, [toolId]: subtext });
      },
      forget: (toolId) => {
        const { subtexts } = getState();
        if (!(toolId in subtexts)) return;
        save(
          Object.fromEntries(
            Object.entries(subtexts).filter(([id]) => id !== toolId),
          ),
        );
      },
      forgetAll: () => {
        save(NONE);
      },
    };
  },
);

export const createToolSubtextStore = toolSubtexts.create;
export const configureToolSubtextPersistence = toolSubtexts.configure;
export const getToolSubtextStore = toolSubtexts.get;
