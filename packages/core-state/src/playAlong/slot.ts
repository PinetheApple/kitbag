import { startWatch, type StartWatch } from '../startOutcome.ts';
import { enterPlayAlongSlot, type PlayAlongPattern } from './pattern.ts';
import type { PlayAlongRuntime } from './runtime.ts';

export interface PlayAlongSlot {
  readonly enter: (slotLost: () => void) => void;
  readonly leave: () => void;
  readonly held: () => boolean;
  readonly starts: StartWatch;
}

export function playAlongSlot(
  runtime: PlayAlongRuntime,
  pattern: () => PlayAlongPattern,
  latencyApplied: (latencyOffsetMs: number) => void,
): PlayAlongSlot {
  let leaving: (() => void) | undefined;
  const starts = startWatch();
  return {
    enter: (slotLost) => {
      if (leaving !== undefined) return;
      const latencyOffsetMs = runtime.latencyOffsetMs();
      const leaveSlot = enterPlayAlongSlot(
        runtime.commands,
        pattern(),
        latencyOffsetMs,
        runtime.yieldStandalone,
        (selected) => {
          starts.started(selected, () => {
            if (leaving !== undefined) slotLost();
          });
        },
      );
      latencyApplied(latencyOffsetMs);
      const stopStarts = runtime.onClickStarting(slotLost);
      const stopLatency = runtime.onLatencyOffset((offsetMs) => {
        runtime.commands.setLatencyOffset(offsetMs);
        latencyApplied(offsetMs);
      });
      leaving = () => {
        stopLatency();
        stopStarts();
        leaveSlot();
      };
    },
    leave: () => {
      const ending = leaving;
      leaving = undefined;
      ending?.();
    },
    held: () => leaving !== undefined,
    starts,
  };
}
