import {
  importableCategories,
  type CategoryPlan,
  type Conflict,
  type ImportCategory,
  type ImportFailure,
  type ImportMode,
  type ImportPlan,
  type Resolution,
  type Resolutions,
} from '@kitbag/core-db';
import type { PickedBackup } from '@kitbag/core-native';
import { createStore } from 'zustand/vanilla';

import {
  categoriesForMode,
  isReplaceConfirmed,
  toggledCategories,
} from './categories.ts';
import { clickSoundLock, type ClickSoundLock } from '../clickSounds/lock.ts';
import { flushStandaloneMetronomePersistence } from '../metronome/standalonePersistence.ts';
import {
  flushToolStores,
  rehydrateToolStores,
} from '../toolStore/toolStoreRegistry.ts';
import { getBackup, type BackupDeps } from './runtime.ts';

export type RestoreFailure = ImportFailure | { readonly kind: 'unreadable' };

export interface OpenableBackup extends PickedBackup {
  readonly replace?: readonly ImportCategory[];
}

export interface RestoreSource {
  readonly name: string;
  readonly bytes: number;
}

export interface RestoreReview {
  readonly phase: 'review' | 'applying';
  readonly source: RestoreSource;
  readonly contents: string;
  readonly plan: ImportPlan;
  readonly resolutions: Resolutions;
  readonly planning: boolean;
  readonly stale: boolean;
}

export type RestoreState =
  | { readonly phase: 'empty' | 'reading' }
  | { readonly phase: 'failed'; readonly failure: RestoreFailure }
  | RestoreReview
  | {
      readonly phase: 'done';
      readonly mode: ImportMode;
      readonly counts: Partial<Record<ImportCategory, CategoryPlan>>;
      readonly soundResets: number;
    };

export interface RestoreActions {
  pick: () => Promise<void>;
  open: (read: () => Promise<OpenableBackup | null>) => Promise<boolean>;
  setMode: (mode: ImportMode) => Promise<void>;
  toggleCategory: (category: ImportCategory) => Promise<void>;
  resolve: (conflict: Conflict, resolution: Resolution) => Promise<void>;
  apply: (typedConfirmation?: string) => Promise<void>;
  reset: () => void;
}

export type RestoreStore = { readonly restore: RestoreState } & RestoreActions;

const EMPTY: RestoreState = { phase: 'empty' };

export function planConflicts(plan: ImportPlan): Conflict[] {
  return plan.categories.flatMap(
    (category) => plan.counts[category]?.conflicts ?? [],
  );
}

export function canApply(state: RestoreState): boolean {
  return (
    state.phase === 'review' &&
    !state.planning &&
    state.plan.unresolved.length === 0
  );
}

export type CommitStep = 'wait' | 'review' | 'confirmReplace' | 'apply';

export function commitStep(state: RestoreState): CommitStep {
  if (state.phase !== 'review' || state.planning) return 'wait';
  if (state.plan.unresolved.length > 0) return 'review';
  return state.plan.mode === 'replace' ? 'confirmReplace' : 'apply';
}

interface PlanRequest {
  readonly mode: ImportMode;
  readonly categories?: readonly ImportCategory[];
  readonly resolutions: Resolutions;
}

export function createRestoreStore(
  deps: () => BackupDeps = getBackup,
  lock: ClickSoundLock = clickSoundLock,
) {
  return createStore<RestoreStore>()((set, get) => {
    let request = 0;
    const show = (restore: RestoreState) => {
      set({ restore });
    };
    const review = () => {
      const { restore } = get();
      return restore.phase === 'review' ? restore : null;
    };

    const replan = async (
      base: Pick<RestoreReview, 'source' | 'contents'>,
      options: PlanRequest,
      stale = false,
    ) => {
      const ticket = ++request;
      const current = review();
      if (current !== null) show({ ...current, planning: true });
      const result = await deps().service().plan(base.contents, options);
      if (ticket !== request) return;
      if (!result.ok) {
        show({ phase: 'failed', failure: result.error });
        return;
      }
      show({
        phase: 'review',
        ...base,
        plan: result.value,
        resolutions: options.resolutions,
        planning: false,
        stale,
      });
    };

    const replanCurrent = (change: (state: RestoreReview) => PlanRequest) => {
      const state = review();
      if (state === null || state.planning) return Promise.resolve();
      return replan(state, change(state));
    };

    const finish = async (state: RestoreReview, confirmReplace: boolean) => {
      show({ ...state, phase: 'applying' });
      flushStandaloneMetronomePersistence();
      await flushToolStores();
      await deps().beforeRestore();
      const result = await lock.run(() =>
        deps().service().apply(state.plan, { confirmReplace }),
      );
      if (result.ok) {
        await rehydrateToolStores();
        show({ phase: 'done', mode: state.plan.mode, ...result.value });
        await deps().afterRestore(result.value);
        return;
      }
      if (result.error.kind === 'stalePlan') {
        const { mode, categories } = state.plan;
        await replan(
          state,
          { mode, categories, resolutions: state.resolutions },
          true,
        );
        return;
      }
      show({ phase: 'failed', failure: result.error });
    };

    const readAndPlan = async (read: () => Promise<OpenableBackup | null>) => {
      request += 1;
      show({ phase: 'reading' });
      let picked;
      try {
        picked = await read();
      } catch {
        show({ phase: 'failed', failure: { kind: 'unreadable' } });
        return;
      }
      if (picked === null) {
        show(EMPTY);
        return;
      }
      const source = { name: picked.name, bytes: picked.bytes };
      await replan(
        { source, contents: picked.contents },
        picked.replace === undefined
          ? { mode: 'merge', resolutions: {} }
          : { mode: 'replace', categories: picked.replace, resolutions: {} },
      );
    };

    return {
      restore: EMPTY,
      pick: () => readAndPlan(() => deps().pick()),
      open: async (read) => {
        if (get().restore.phase === 'applying') return false;
        await readAndPlan(read);
        return true;
      },
      setMode: (mode) =>
        replanCurrent(({ plan, resolutions }) => ({
          mode,
          categories: categoriesForMode(
            plan.categories,
            mode,
            importableCategories(plan.file),
          ),
          resolutions,
        })),
      toggleCategory: (category) =>
        replanCurrent(({ plan, resolutions }) => ({
          mode: plan.mode,
          categories: toggledCategories(
            plan.categories,
            category,
            plan.mode,
            importableCategories(plan.file),
          ),
          resolutions,
        })),
      resolve: (conflict, resolution) =>
        replanCurrent(({ plan, resolutions }) => ({
          mode: plan.mode,
          categories: plan.categories,
          resolutions: {
            ...resolutions,
            [conflict.category]: {
              ...resolutions[conflict.category],
              [conflict.key]: resolution,
            },
          },
        })),
      apply: async (typedConfirmation = '') => {
        const state = get().restore;
        if (state.phase !== 'review' || !canApply(state)) return;
        const replacing = state.plan.mode === 'replace';
        if (replacing && !isReplaceConfirmed(typedConfirmation)) return;
        await finish(state, replacing);
      },
      reset: () => {
        request += 1;
        show(EMPTY);
      },
    };
  });
}

export const restoreStore = createRestoreStore();
