// react-test-renderer is deprecated, but it alone renders hooks with no DOM.
/* eslint-disable @typescript-eslint/no-deprecated */
import { act, createElement } from 'react';
import { create, type ReactTestRenderer } from 'react-test-renderer';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createStore } from 'zustand/vanilla';

import type { AdvancingState } from '../playOrder/autoAdvance.ts';
import { BARS, SONG_ID } from '../songPlayer/store.test-helper.ts';
import type { SessionStatus } from '../stemPlayer/mixerSession.ts';
import { ADVANCE_OUTCOME } from '../stemPlayer/songEnd.ts';
import type { StemPlayerStatus } from '../stemPlayer/store.ts';
import { at, BARS as STEM_BARS } from '../stemPlayer/store.test-helper.ts';
import type { PlayerSource } from './playerSource.ts';
import { OTHER, playing, twoSongs } from './songView.test-helper.ts';
import {
  OTHER as OTHER_STEMS,
  playing as playingStems,
  twoStemSongs,
} from './stemView.test-helper.ts';
import {
  SONG_KIND,
  STEM_KIND,
  useHeldFrame,
  useViewedSource,
} from './useViewedPlayer.ts';
import { startedSetlist } from './view.test-helper.ts';

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const HELD_START = 1.5;
const NOT_PLAYING = OTHER + 1;
const UNPLAYABLE: readonly StemPlayerStatus[] = ['missing', 'failed'];

function idleSession() {
  return createStore<SessionStatus>(() => ({ status: 'idle' }));
}

function notAdvancing() {
  return createStore<AdvancingState>(() => ({ advancing: false }));
}

async function songWorld(stem = idleSession()) {
  const { player, view } = await playing(twoSongs(), startedSetlist());
  const advancing = notAdvancing();
  const kind = {
    ...SONG_KIND,
    live: player,
    view,
    sessions: { song: player, stem, advancing },
  };
  return { player, view, advancing, kind };
}

async function stemWorld() {
  const { player, view } = await playingStems(twoStemSongs(), startedSetlist());
  const kind = {
    ...STEM_KIND,
    live: player,
    view,
    sessions: { song: idleSession(), stem: player, advancing: notAdvancing() },
  };
  return { player, view, kind };
}

type World = Awaited<ReturnType<typeof songWorld>>;
type StemWorld = Awaited<ReturnType<typeof stemWorld>>;

interface Seen {
  source?: PlayerSource<unknown>;
  held?: number | null;
}

interface ProbeProps<K> {
  readonly kind: K;
  readonly id: number;
  readonly focused: boolean;
  readonly seen: Seen;
}

function SongProbe({ kind, id, focused, seen }: ProbeProps<World['kind']>) {
  seen.source = useViewedSource(kind, id, true, focused, BARS);
  seen.held = useHeldFrame(kind.view, seen.source.viewing);
  return null;
}

function StemProbe({ kind, id, focused, seen }: ProbeProps<StemWorld['kind']>) {
  seen.source = useViewedSource(kind, id, true, focused, STEM_BARS);
  return null;
}

let renderer: ReactTestRenderer | undefined;

async function flush() {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
}

async function viewing(world: World, seen: Seen, focused = true) {
  await act(async () => {
    renderer = create(
      createElement(SongProbe, { kind: world.kind, id: OTHER, focused, seen }),
    );
    await Promise.resolve();
  });
  await flush();
}

async function refocus(world: World, seen: Seen) {
  await act(async () => {
    renderer?.update(
      createElement(SongProbe, {
        kind: world.kind,
        id: OTHER,
        focused: true,
        seen,
      }),
    );
    await Promise.resolve();
  });
}

let world: World;
const seen: Seen = {};

beforeEach(async () => {
  world = await songWorld();
});

afterEach(() => {
  act(() => {
    renderer?.unmount();
  });
  renderer = undefined;
});

describe('the player source of a viewed song', () => {
  it('reads the view store and leaves the playing song alone', async () => {
    await viewing(world, seen);
    expect(seen.source?.viewing).toBe(true);
    expect(seen.source?.store).toBe(world.view);
    expect(world.view.getState()).toMatchObject({
      status: 'ready',
      songId: OTHER,
    });
    expect(world.player.getState().songId).toBe(SONG_ID);
  });

  it('shows the held start as the playhead', async () => {
    await viewing(world, seen);
    act(() => {
      world.view.getState().seek(at(HELD_START));
    });
    expect(seen.held).toBe(at(HELD_START));
  });

  it('turns live once Play starts the song', async () => {
    await viewing(world, seen);
    let outcome: unknown;
    await act(async () => {
      outcome = await world.view.getState().play();
    });
    expect(outcome).toBe(ADVANCE_OUTCOME.playing);
    expect(seen.source?.viewing).toBe(false);
    expect(seen.source?.store).toBe(world.player);
    expect(seen.held).toBeNull();
    expect(world.view.getState().status).toBe('idle');
  });

  it('turns live and lets the view go when the song plays from elsewhere', async () => {
    await viewing(world, seen);
    await act(async () => {
      await world.player.getState().open(OTHER, BARS).loaded;
    });
    expect(seen.source?.viewing).toBe(false);
    expect(world.view.getState().status).toBe('idle');
  });

  it('stays live when the route moves to another song', async () => {
    await viewing(world, seen);
    await act(async () => {
      renderer?.update(
        createElement(SongProbe, {
          kind: world.kind,
          id: NOT_PLAYING,
          focused: true,
          seen,
        }),
      );
      await Promise.resolve();
    });
    expect(seen.source?.viewing).toBe(false);
    expect(seen.source?.store).toBe(world.player);
    expect(world.view.getState().status).toBe('idle');
  });
});

describe('a viewed song once the session ends', () => {
  it('turns live once the other song stops and nothing else plays', async () => {
    await viewing(world, seen);
    act(() => {
      world.player.getState().close();
    });
    expect(seen.source?.viewing).toBe(false);
    expect(seen.source?.store).toBe(world.player);
    expect(world.view.getState().status).toBe('idle');
  });

  it('stays viewing while a stem song still holds the session', async () => {
    world = await songWorld(
      createStore<SessionStatus>(() => ({ status: 'ready' })),
    );
    await viewing(world, seen);
    act(() => {
      world.player.getState().close();
    });
    expect(seen.source?.viewing).toBe(true);
  });

  it('stays viewing while the song store is loading another song, then turns live on this one', async () => {
    await viewing(world, seen);
    let loaded: Promise<unknown> | undefined;
    act(() => {
      loaded = world.player.getState().open(NOT_PLAYING, BARS).loaded;
    });
    expect(world.player.getState().status).toBe('loading');
    expect(seen.source?.viewing).toBe(true);
    await act(async () => {
      await loaded;
    });
    expect(world.player.getState()).toMatchObject({
      status: 'ready',
      songId: NOT_PLAYING,
    });
    expect(seen.source?.viewing).toBe(true);
    await act(async () => {
      await world.player.getState().open(OTHER, BARS).loaded;
    });
    expect(seen.source?.viewing).toBe(false);
  });

  it.each(UNPLAYABLE)(
    'turns live when the other song is %s and no advance runs',
    async (status) => {
      await viewing(world, seen);
      act(() => {
        world.player.setState({ status });
      });
      expect(seen.source?.viewing).toBe(false);
    },
  );

  it.each(UNPLAYABLE)(
    'stays viewing while a setlist advance skips a %s song',
    async (status) => {
      await viewing(world, seen);
      act(() => {
        world.advancing.setState({ advancing: true });
        world.player.setState({ status });
      });
      expect(seen.source?.viewing).toBe(true);
      await act(async () => {
        await world.player.getState().open(NOT_PLAYING, BARS).loaded;
        world.advancing.setState({ advancing: false });
      });
      expect(seen.source?.viewing).toBe(true);
    },
  );

  it('stays viewing on refocus when a third song took the session meanwhile', async () => {
    await viewing(world, seen, false);
    act(() => {
      world.player.getState().close();
    });
    expect(seen.source?.viewing).toBe(true);
    await act(async () => {
      await world.player.getState().open(NOT_PLAYING, BARS).loaded;
    });
    await refocus(world, seen);
    expect(seen.source?.viewing).toBe(true);
  });

  it('turns live on refocus when the session is still released', async () => {
    await viewing(world, seen, false);
    act(() => {
      world.player.getState().close();
    });
    expect(seen.source?.viewing).toBe(true);
    await refocus(world, seen);
    expect(seen.source?.viewing).toBe(false);
    expect(seen.source?.store).toBe(world.player);
  });

  it('turns a viewed stem song live once the other stem song stops', async () => {
    const stems = await stemWorld();
    await act(async () => {
      renderer = create(
        createElement(StemProbe, {
          kind: stems.kind,
          id: OTHER_STEMS,
          focused: true,
          seen,
        }),
      );
      await Promise.resolve();
    });
    await flush();
    expect(seen.source?.viewing).toBe(true);
    act(() => {
      stems.player.getState().close();
    });
    expect(seen.source?.viewing).toBe(false);
    expect(seen.source?.store).toBe(stems.player);
    expect(stems.view.getState().status).toBe('idle');
  });
});
