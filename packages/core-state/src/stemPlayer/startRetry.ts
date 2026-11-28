import { clearStartFailed } from '../startOutcome.ts';
import type { MixerRuntime } from './runtime.ts';
import type { StemPlayerActions, StemPlayerState } from './store.ts';

export interface StartRetryContext {
  readonly set: (change: Pick<StemPlayerState, 'startFailedAt'>) => void;
  readonly get: () => Pick<StemPlayerState, 'startFailedAt'> &
    Pick<StemPlayerActions, 'togglePlay'>;
  readonly runtimeOf: () => Pick<MixerRuntime, 'engine'>;
  readonly counting: () => boolean;
}

export function startRetryActions({
  set,
  get,
  runtimeOf,
  counting,
}: StartRetryContext): Pick<
  StemPlayerActions,
  'retryStart' | 'dismissStartFailed'
> {
  const dismissStartFailed = () => {
    clearStartFailed(set, get);
  };
  return {
    dismissStartFailed,
    retryStart: () => {
      dismissStartFailed();
      if (runtimeOf().engine.playing() || counting()) return;
      get().togglePlay();
    },
  };
}
