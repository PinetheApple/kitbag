import { useCallback, type Dispatch, type SetStateAction } from 'react';
import { useAnimatedReaction, type SharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import type { HoldSession } from '../logic.ts';

export interface HoldSignals {
  readonly session: SharedValue<HoldSession>;
  readonly tightenings: SharedValue<number>;
  readonly finished: SharedValue<boolean>;
}

interface Totals {
  readonly inBandSeconds: number;
  readonly sessionSeconds: number;
}

export interface HoldMirrorHandlers {
  readonly onTighten: () => void;
  readonly onFinish: () => void;
}

export function useHoldMirror<S extends Totals>(
  { session, tightenings, finished }: HoldSignals,
  setState: Dispatch<SetStateAction<S>>,
  { onTighten, onFinish }: HoldMirrorHandlers,
): void {
  const setInBandSeconds = useCallback(
    (seconds: number) => {
      setState((now) => ({ ...now, inBandSeconds: seconds }));
    },
    [setState],
  );
  const setSessionSeconds = useCallback(
    (seconds: number) => {
      setState((now) => ({ ...now, sessionSeconds: seconds }));
    },
    [setState],
  );

  useAnimatedReaction(
    () => tightenings.value,
    (now, before) => {
      if (before !== null && now > before) scheduleOnRN(onTighten);
    },
  );
  useAnimatedReaction(
    () => finished.value,
    (now, before) => {
      if (now && before === false) scheduleOnRN(onFinish);
    },
  );
  useAnimatedReaction(
    () => Math.floor(session.value.inBandSeconds),
    (now, before) => {
      if (now !== before) scheduleOnRN(setInBandSeconds, now);
    },
  );
  useAnimatedReaction(
    () => Math.floor(session.value.sessionSeconds),
    (now, before) => {
      if (now !== before) scheduleOnRN(setSessionSeconds, now);
    },
  );
}
