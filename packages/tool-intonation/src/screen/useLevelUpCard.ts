import type { ToolHaptics } from '@kitbag/core-plugin-api';
import { intonationHold } from '@kitbag/core-design';
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  type Dispatch,
  type SetStateAction,
} from 'react';

import type { BandCents } from '../logic.ts';

export interface LevelUp {
  readonly from: BandCents;
  readonly to: BandCents;
}

interface CardState {
  readonly band: BandCents;
  readonly levelUp: LevelUp | null;
}

export interface LevelUpCard {
  readonly show: (to: BandCents) => void;
  readonly clear: () => void;
}

export function useLevelUpCard<S extends CardState>(
  haptics: ToolHaptics,
  setState: Dispatch<SetStateAction<S>>,
): LevelUpCard {
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clear = useCallback(() => {
    if (timer.current !== null) clearTimeout(timer.current);
    timer.current = null;
  }, []);

  const show = useCallback(
    (to: BandCents) => {
      haptics.confirm();
      clear();
      timer.current = setTimeout(() => {
        timer.current = null;
        setState((now) => ({ ...now, levelUp: null }));
      }, intonationHold.levelUpCardMs);
      setState((now) => ({
        ...now,
        band: to,
        levelUp: { from: now.band, to },
      }));
    },
    [haptics, clear, setState],
  );

  useEffect(() => clear, [clear]);

  return useMemo(() => ({ show, clear }), [show, clear]);
}
