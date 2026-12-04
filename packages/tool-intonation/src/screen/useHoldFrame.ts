import type { ToolTone, ToolTuner } from '@kitbag/core-plugin-api';
import { useCallback, useMemo } from 'react';
import {
  useFrameCallback,
  useSharedValue,
  type FrameInfo,
  type SharedValue,
} from 'react-native-reanimated';

import {
  accumulateHold,
  centsFromPure,
  isHoldSessionDone,
  startHoldSession,
  type HoldSession,
  type IntonationTarget,
} from '../logic.ts';
import { noteAbove } from './earText.ts';
import { paint, useHoldLive, type HoldLive } from './holdLive.ts';

const MS_PER_SECOND = 1000;
const NO_FRAME = -1;
const MAX_COUNTED_FRAME_MS = 100;

export interface HoldFrame {
  readonly live: HoldLive;
  readonly session: SharedValue<HoldSession>;
  readonly running: SharedValue<boolean>;
  readonly tightenings: SharedValue<number>;
  readonly finished: SharedValue<boolean>;
  readonly noSound: SharedValue<boolean>;
  readonly arm: (fresh: HoldSession, target: IntonationTarget) => void;
}

export function useHoldFrame(tone: ToolTone, tuner: ToolTuner): HoldFrame {
  const { reads, noNote } = tuner;
  const offsets = useMemo(
    () => tone.constants.intervals.map((interval) => interval.centsFromEqual),
    [tone],
  );
  const live = useHoldLive();
  const session = useSharedValue(startHoldSession());
  const running = useSharedValue(false);
  const lastFrameMs = useSharedValue(NO_FRAME);
  const intervalIndex = useSharedValue(0);
  const note = useSharedValue('');
  const tightenings = useSharedValue(0);
  const finished = useSharedValue(false);
  const noSound = useSharedValue(false);

  const pureOffset = useCallback(
    (index: number) => {
      'worklet';
      return offsets[index] ?? 0;
    },
    [offsets],
  );

  const onFrame = useCallback(
    (frame: FrameInfo) => {
      'worklet';
      if (!running.value) return;
      noSound.value = reads.noSound();
      const last = lastFrameMs.value;
      lastFrameMs.value = frame.timestamp;
      if (last === NO_FRAME) return;
      const heard = reads.canHear() && reads.targetNote() !== noNote;
      const cents = heard
        ? centsFromPure(reads.cents(), intervalIndex.value, pureOffset)
        : null;
      const gapMs = Math.min(frame.timestamp - last, MAX_COUNTED_FRAME_MS);
      const before = session.value;
      const after = accumulateHold(before, {
        centsFromPure: cents,
        dtSeconds: gapMs / MS_PER_SECOND,
      });
      session.value = after;
      paint(live, after, cents, note.value);
      if (after.band !== before.band) tightenings.value += 1;
      if (isHoldSessionDone(after)) {
        running.value = false;
        finished.value = true;
      }
    },
    [
      running,
      noSound,
      lastFrameMs,
      reads,
      noNote,
      intervalIndex,
      pureOffset,
      session,
      live,
      note,
      tightenings,
      finished,
    ],
  );
  useFrameCallback(onFrame);

  const arm = useCallback(
    (fresh: HoldSession, target: IntonationTarget) => {
      const heading = noteAbove(target.rootMidi, target.intervalIndex);
      session.value = fresh;
      intervalIndex.value = target.intervalIndex;
      note.value = heading;
      lastFrameMs.value = NO_FRAME;
      finished.value = false;
      noSound.value = false;
      paint(live, fresh, null, heading);
    },
    [session, intervalIndex, note, lastFrameMs, finished, noSound, live],
  );

  return useMemo(
    () => ({ live, session, running, tightenings, finished, noSound, arm }),
    [live, session, running, tightenings, finished, noSound, arm],
  );
}
