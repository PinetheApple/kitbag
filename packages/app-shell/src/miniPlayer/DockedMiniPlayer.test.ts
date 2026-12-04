import type { ToolPlugin } from '@kitbag/core-plugin-api';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

type Props = Record<string, unknown>;
type FakeTool = Pick<ToolPlugin, 'id' | 'miniPlayer'>;

const world = vi.hoisted(() => ({
  songShown: false,
  off: [] as string[],
  drawn: [] as [string, Props][],
  push: vi.fn<(href: string) => void>(),
  droneShown: false,
  syncShown: true,
  tools: [] as readonly FakeTool[],
}));

const recorder = vi.hoisted(
  () =>
    (name: string) =>
    <P extends object>(props: P) => {
      world.drawn.push([name, props as Props]);
      return null;
    },
);

vi.mock('expo-router', () => ({ useRouter: () => ({ push: world.push }) }));
vi.mock('@/listening/MiniPlayer', () => ({
  MiniPlayer: recorder('MiniPlayer'),
  useMiniPlayerShown: () => world.songShown,
}));
vi.mock('@kitbag/core-state', async (original) => ({
  ...(await original<Record<string, unknown>>()),
  useTools: <T>(selector: (state: { readonly off: string[] }) => T) =>
    selector(world),
}));
vi.mock('@/listening/useMixerFrame', () => ({
  useMixerFrame: () => undefined,
}));
vi.mock('@/tools/compiledToolsContext', () => ({
  useCompiledTools: () => ({ registered: world.tools }),
}));
vi.mock('@/runtime/libraryRoutes', () => ({
  useLibraryRoutes: () => ({ openSong: vi.fn(), openStemSet: vi.fn() }),
}));

const { DockedMiniPlayer } = await import('./DockedMiniPlayer.tsx');
const { TOOL_ID, TOOL_ROUTES } = await import('../home/toolRoutes.ts');

world.tools = [
  { id: TOOL_ID.tuner },
  {
    id: TOOL_ID.sync,
    miniPlayer: {
      Player: recorder('PlayAlongMiniPlayer'),
      useShown: () => world.syncShown,
    },
  },
  {
    id: TOOL_ID.drone,
    miniPlayer: {
      Player: recorder('DroneMiniPlayer'),
      useShown: () => world.droneShown,
    },
  },
];

const BOTTOM = 24;

function render(songShown: boolean, off: string[] = []) {
  world.songShown = songShown;
  world.off = off;
  world.drawn.length = 0;
  renderToStaticMarkup(
    createElement(DockedMiniPlayer, {
      bottomInset: BOTTOM,
      onOpenQueue: vi.fn(),
    }),
  );
  return world.drawn;
}

beforeEach(() => {
  vi.clearAllMocks();
  world.droneShown = false;
  world.syncShown = true;
});

describe('the docked mini-player', () => {
  it('shows only the song mini-player while a song is shown', () => {
    expect(render(true).map(([name]) => name)).toEqual(['MiniPlayer']);
  });

  it('shows only the Play along mini-player otherwise', () => {
    const drawn = render(false);
    expect(drawn.map(([name]) => name)).toEqual(['PlayAlongMiniPlayer']);
    expect(drawn[0]?.[1].bottomInset).toBe(BOTTOM);
  });

  it('reopens Play along from its mini-player', () => {
    const [[, props] = ['', {}]] = render(false);
    (props.onOpen as () => void)();
    expect(world.push).toHaveBeenCalledExactlyOnceWith(TOOL_ROUTES.sync.home);
  });

  it('shows no Play along mini-player while Play along is off', () => {
    expect(render(false, [TOOL_ID.sync])).toEqual([]);
  });

  it('shows the next switched-on tool with something to show', () => {
    world.droneShown = true;
    const [[name, props] = ['', {}]] = render(false, [TOOL_ID.sync]);
    expect(name).toBe('DroneMiniPlayer');
    (props.onOpen as () => void)();
    expect(world.push).toHaveBeenCalledExactlyOnceWith(TOOL_ROUTES.drone.home);
  });

  it('docks nothing with no song and nothing locked', () => {
    world.syncShown = false;
    expect(render(false)).toEqual([]);
  });

  it('still shows the song mini-player while Play along is off', () => {
    expect(render(true, [TOOL_ID.sync]).map(([name]) => name)).toEqual([
      'MiniPlayer',
    ]);
  });
});
