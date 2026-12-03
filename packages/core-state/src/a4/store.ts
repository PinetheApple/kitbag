import { KB_RESULT, KB_TUNER_A4_HZ } from '@kitbag/core-native';
import { createStore, type StoreApi } from 'zustand/vanilla';

import {
  busyRetryDelay,
  createCommandQueue,
  sendWithBusyRetry,
  type TunerCommands,
  type Wait,
} from '../tuner/commands.ts';
import { getTunerRuntime } from '../tuner/runtime.ts';

export type A4Commands = Pick<TunerCommands, 'tunerSetA4'>;

export interface A4State {
  /** null until the user picks one: KB_TUNER_A4_HZ.default is in force. */
  readonly a4Hz: number | null;
  /** The kb_result of the last push that failed, or `rejected` when the native call threw. */
  readonly pushError: number | 'rejected' | null;
}

export interface A4Actions {
  /** See kb_tuner_set_a4. */
  setA4: (hz: number) => void;
  /** Sends the A4 in force. Call at startup: the engine outlives a JS reload. */
  push: () => Promise<void>;
}

export type A4Store = A4State & A4Actions;

export function a4InForce(state: Pick<A4State, 'a4Hz'>): number {
  return state.a4Hz ?? KB_TUNER_A4_HZ.default;
}

export interface A4StoreDeps {
  readonly commands?: () => A4Commands;
  readonly wait?: Wait;
}

export function createA4Store(deps: A4StoreDeps = {}): StoreApi<A4Store> {
  const commands = deps.commands ?? (() => getTunerRuntime().commands);
  const wait = deps.wait ?? busyRetryDelay;
  const queue = createCommandQueue();

  return createStore<A4Store>((set, get) => {
    const push = () =>
      queue.run(async () => {
        const hz = a4InForce(get());
        try {
          const result = await sendWithBusyRetry(
            () => commands().tunerSetA4(hz),
            wait,
          );
          set({ pushError: result === KB_RESULT.KB_OK ? null : result });
        } catch {
          set({ pushError: 'rejected' });
        }
      });

    return {
      a4Hz: null,
      pushError: null,
      setA4: (hz) => {
        if (!Number.isFinite(hz) || hz <= 0) return;
        set({ a4Hz: hz });
        void push();
      },
      push,
    };
  });
}

export const a4Store = createA4Store();
