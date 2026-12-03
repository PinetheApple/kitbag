import type { ToolTuner } from '@kitbag/core-plugin-api';
import { useCallback, useEffect, useMemo, useRef } from 'react';

export type MicIssue = 'micDenied' | 'micFailed';
export type MicOutcome = 'ok' | MicIssue;

export interface MicSession {
  readonly open: (targetMidi: number) => Promise<MicOutcome>;
  readonly aim: (targetMidi: number) => Promise<boolean>;
  readonly close: () => void;
  readonly isAlive: () => boolean;
}

export function useMicSession(tuner: ToolTuner, okCode: number): MicSession {
  const alive = useRef(true);
  const opened = useRef(false);

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  const aim = useCallback(
    async (targetMidi: number) => {
      const aimed = await tuner
        .setTargetNote(targetMidi)
        .catch(() => Number.NaN);
      return aimed === okCode;
    },
    [tuner, okCode],
  );

  const open = useCallback(
    async (targetMidi: number): Promise<MicOutcome> => {
      const started = await tuner.start().catch(() => Number.NaN);
      if (started === tuner.micDenied) return 'micDenied';
      opened.current = started === okCode;
      if (!opened.current) return 'micFailed';
      return (await aim(targetMidi)) ? 'ok' : 'micFailed';
    },
    [tuner, okCode, aim],
  );

  const close = useCallback(() => {
    if (!opened.current) return;
    opened.current = false;
    void tuner.stop();
  }, [tuner]);

  const isAlive = useCallback(() => alive.current, []);

  return useMemo(
    () => ({ open, aim, close, isAlive }),
    [open, aim, close, isAlive],
  );
}
