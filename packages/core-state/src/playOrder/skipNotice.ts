import { ARRIVAL, type ArrivalEvent } from './autoAdvance.ts';
import type { PlayerKind } from './order.ts';
import {
  absentSkipsText,
  SKIP,
  skippedText,
  type SkippedSong,
} from './queuedSongText.ts';

export interface SkipNotice {
  readonly message: string;
  readonly absentKind: PlayerKind | null;
}

function absentKindOf(skipped: SkippedSong): PlayerKind | null {
  return skipped.reason === SKIP.absent ? (skipped.kinds[0] ?? null) : null;
}

function noticeOf(skipped: SkippedSong, message: string): SkipNotice {
  return { message, absentKind: absentKindOf(skipped) };
}

export function skipNoticeOf(
  arrival: ArrivalEvent,
  repeatAll: boolean,
): SkipNotice | null {
  if (arrival.kind === ARRIVAL.gaveUp) {
    const { skipped } = arrival;
    const stoppedRepeat = repeatAll && skipped.reason === SKIP.absent;
    return noticeOf(
      skipped,
      stoppedRepeat ? absentSkipsText(skipped.tools) : skippedText(skipped),
    );
  }
  if (arrival.kind !== ARRIVAL.playing || arrival.skipped === null) return null;
  return noticeOf(arrival.skipped, skippedText(arrival.skipped));
}
