import { ADVANCE_CAUSE, type AdvanceCause } from '../stemPlayer/songEnd.ts';
import type { AdvancingPlayer, AdvancingPlayers } from './autoAdvance.ts';
import { ADVANCE, type Advance, type PlayerKind } from './order.ts';
import { SKIP, type Skip, type SkippedSong } from './queuedSongText.ts';
import { REPEAT, type RepeatMode } from './repeat.ts';

export interface RunOut {
  readonly from: PlayerKind;
  readonly lastAdvance: Advance['kind'];
  readonly skipped: SkippedSong | null;
  readonly failedOpen: boolean;
}

const SAID_ON_GIVING_UP: readonly Skip[] = [SKIP.deleted, SKIP.absent];

export function repeatSong(player: AdvancingPlayer): void {
  if (player.stillEnded() && !player.loopHeld()) player.replay();
}

export const repeatsAlone = (
  mode: RepeatMode | undefined,
  cause: AdvanceCause,
  { lastAdvance, failedOpen, skipped }: RunOut,
): boolean =>
  cause === ADVANCE_CAUSE.ended &&
  mode === REPEAT.all &&
  lastAdvance === ADVANCE.end &&
  !failedOpen &&
  skipped?.reason !== SKIP.absent;

export function runOut(
  players: AdvancingPlayers,
  mode: RepeatMode | undefined,
  cause: AdvanceCause,
  out: RunOut,
): SkippedSong | null {
  const player = players[out.from];
  if (repeatsAlone(mode, cause, out)) {
    repeatSong(player);
    return null;
  }
  player.stopAdvancing();
  const { skipped } = out;
  return skipped !== null && SAID_ON_GIVING_UP.includes(skipped.reason)
    ? skipped
    : null;
}
