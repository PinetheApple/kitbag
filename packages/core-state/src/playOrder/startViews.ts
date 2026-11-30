import { ADVANCE_CAUSE, type AdvanceCause } from '../stemPlayer/songEnd.ts';
import type { AdvancingPlayer, AutoAdvanceDeps } from './autoAdvance.ts';

type StartView = AdvancingPlayer['paused'] | AdvancingPlayer['fromCard'];

function startingAs(player: AdvancingPlayer, view: StartView): AdvancingPlayer {
  const { advanceTo, playNow, ...others } = player;
  const started = { ...others, takeOver: view.takeOver };
  const advance = advanceTo === undefined ? undefined : view.advanceTo;
  const now =
    'playNow' in view && playNow !== undefined ? view.playNow : undefined;
  return {
    ...started,
    ...(advance === undefined ? {} : { advanceTo: advance }),
    ...(now === undefined ? {} : { playNow: now }),
  };
}

function startingWith(
  deps: AutoAdvanceDeps,
  viewOf: (player: AdvancingPlayer) => StartView,
): AutoAdvanceDeps {
  const { stems, song } = deps.players;
  return {
    ...deps,
    players: {
      stems: startingAs(stems, viewOf(stems)),
      song: startingAs(song, viewOf(song)),
    },
  };
}

export function pressedOnCard(deps: AutoAdvanceDeps): AutoAdvanceDeps {
  return startingWith(deps, (player) => player.fromCard);
}

export function startingFor(
  deps: AutoAdvanceDeps,
  cause: AdvanceCause,
): AutoAdvanceDeps {
  if (cause === ADVANCE_CAUSE.nextPaused)
    return startingWith(deps, (player) => player.paused);
  if (cause === ADVANCE_CAUSE.next) return pressedOnCard(deps);
  return deps;
}
