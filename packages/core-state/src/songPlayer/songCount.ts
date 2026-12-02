import { countPending } from '@kitbag/core-native';
import type { StoreApi } from 'zustand/vanilla';

import { usableDownbeats } from '../stemPlayer/bars.ts';
import { releaseClick } from '../stemPlayer/clickActions.ts';
import type {
  mixerSession,
  MixerSessionContext,
} from '../stemPlayer/mixerSession.ts';
import {
  showCountOnSongCard,
  songTransportRequests,
  type SongTransportRequestOptions,
} from '../stemPlayer/notificationTransport.ts';
import type { MixerRuntime } from '../stemPlayer/runtime.ts';
import { songStart, type SongStart } from '../stemPlayer/songStart.ts';
import { songStarting } from '../stemPlayer/songStarting.ts';
import { showStartRefused } from '../stemPlayer/songTransport.ts';
import { secondsToFrames } from '../stemPlayer/time.ts';
import type { SongPlayerActions } from './actions.ts';
import type { SongPlayerState } from './state.ts';

type CountState = Pick<
  SongPlayerState,
  'beats' | 'downbeatIndices' | 'engineRate' | 'countEndFrame'
>;

type SongPlayerStoreApi = Pick<
  StoreApi<
    SongPlayerState &
      Pick<SongPlayerActions, 'togglePlay' | 'playFromCard' | 'seek'>
  >,
  'getState' | 'subscribe'
>;

type CardPresses = Pick<SongTransportRequestOptions, 'next' | 'previous'>;

export interface CountSounds {
  readonly countArmed: () => void;
  readonly countDropped: () => void;
}

export function countingNow(
  get: () => Pick<SongPlayerState, 'countEndFrame'>,
  runtimeOf: () => MixerRuntime,
): () => boolean {
  return () => countPending(get().countEndFrame, runtimeOf().engine.nowFrame());
}

function firstBarFrame({
  beats,
  downbeatIndices,
  engineRate,
}: CountState): number {
  const first = usableDownbeats(downbeatIndices, beats.length)[0] ?? 0;
  return secondsToFrames(beats[first] ?? 0, engineRate);
}

function showCountOutsideApp(
  mixer: ReturnType<typeof mixerSession>,
  store: SongPlayerStoreApi,
  runtimeOf: () => MixerRuntime,
  start: SongStart,
  presses: CardPresses,
): void {
  mixer.onScrubSeek(start.afterSeek);
  mixer.onClickReleased(start.endCountNow);
  const card = showCountOnSongCard(
    store,
    runtimeOf,
    start.counting,
    mixer.card,
  );
  mixer.onSongTransport(
    songTransportRequests({
      get: store.getState,
      runtimeOf,
      counting: start.counting,
      stopCount: () => {
        card.stopped();
        start.stop();
      },
      ...presses,
    }),
  );
}

function lendSoundsForCount(
  store: SongPlayerStoreApi,
  sounds: CountSounds,
): void {
  store.subscribe(({ countEndFrame }, previous) => {
    if (countEndFrame === previous.countEndFrame || countEndFrame === null)
      return;
    sounds.countArmed();
  });
}

// A Play the engine refused never played, so its retry counts in again.
function playedMark(session: () => number) {
  let playedIn: number | null = null;
  let before: number | null = null;
  return {
    here: () => playedIn === session(),
    take: () => {
      before = playedIn;
      playedIn = session();
    },
    restore: () => {
      playedIn = before;
    },
    forget: () => {
      playedIn = null;
    },
  };
}

export function songCount(
  context: MixerSessionContext<SongPlayerState>,
  mixer: ReturnType<typeof mixerSession>,
  store: SongPlayerStoreApi,
  sounds: CountSounds,
  presses: CardPresses,
  now: () => number,
): SongStart {
  const { get, runtimeOf, session } = context;
  const played = playedMark(session);
  const refused = showStartRefused(
    context.set,
    get,
    runtimeOf,
    mixer.card,
    now,
  );
  const start = songStart({
    ...context,
    runtimeOf: () => ({
      ...runtimeOf(),
      countInBars: () => get().clickSettings.countInBars,
    }),
    releaseClick: () => releaseClick(context),
    startFailed: (origin) => {
      played.restore();
      refused(origin);
    },
  });
  const atTop = (head: number) =>
    !played.here() && head <= firstBarFrame(get());
  const count: SongStart = {
    ...start,
    play: (head, origin) => {
      const fromTop = atTop(head);
      played.take();
      if (fromTop) {
        start.play(head, origin);
        return;
      }
      songStarting();
      start.playWithoutCount(origin);
    },
    cancel: () => {
      const cancelled = start.cancel();
      if (!cancelled) return false;
      played.forget();
      sounds.countDropped();
      return true;
    },
    stop: () => {
      const lent = !get().click;
      const stopped = start.stop();
      if (stopped && lent) sounds.countDropped();
      return stopped;
    },
    afterSeek: (frame) => {
      const idle = !runtimeOf().engine.playing() && !start.counting();
      if (idle && frame <= firstBarFrame(get())) played.forget();
      start.afterSeek(frame);
    },
  };
  showCountOutsideApp(mixer, store, runtimeOf, count, presses);
  lendSoundsForCount(store, sounds);
  return count;
}
