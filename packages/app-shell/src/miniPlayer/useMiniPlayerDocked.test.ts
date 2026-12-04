import type { ToolPlugin } from '@kitbag/core-plugin-api';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

type FakeTool = Pick<ToolPlugin, 'id' | 'miniPlayer'>;

const shown = vi.hoisted(() => ({
  song: false,
  playAlong: false,
  drone: false,
  settled: true,
  off: [] as string[],
  tools: [] as readonly FakeTool[],
}));

vi.mock('@/listening/MiniPlayer', () => ({
  useMiniPlayerShown: () => shown.song,
}));
vi.mock('@/tools/compiledToolsContext', () => ({
  useCompiledTools: () => ({ registered: shown.tools }),
}));
vi.mock('@kitbag/core-state', async (original) => ({
  ...(await original<Record<string, unknown>>()),
  useTools: <T>(selector: (state: { readonly off: string[] }) => T) =>
    selector(shown),
}));
vi.mock('./useDockSettled', () => ({ useDockSettled: () => shown.settled }));

const { useAnyMiniPlayerDocked, useSongMiniPlayerDocked } =
  await import('./useMiniPlayerDocked.ts');
const { TOOL_ID } = await import('../home/registry.ts');

const Player = () => null;
shown.tools = [
  { id: TOOL_ID.tuner },
  { id: TOOL_ID.sync, miniPlayer: { Player, useShown: () => shown.playAlong } },
  { id: TOOL_ID.drone, miniPlayer: { Player, useShown: () => shown.drone } },
];

function useDockedWhere(
  song: boolean,
  playAlong: boolean,
  settled = true,
  off: string[] = [],
  drone = false,
) {
  Object.assign(shown, { song, playAlong, settled, off, drone });
  const docked = { lists: false, player: false };
  const Probe = () => {
    docked.lists = useAnyMiniPlayerDocked();
    docked.player = useSongMiniPlayerDocked();
    return null;
  };
  renderToStaticMarkup(createElement(Probe));
  return docked;
}

describe('where a mini-player docks', () => {
  it('docks a song on Home, the lists and a viewed player', () => {
    expect(useDockedWhere(true, false)).toEqual({ lists: true, player: true });
  });

  it('docks Play along on Home and the lists only', () => {
    expect(useDockedWhere(false, true)).toEqual({ lists: true, player: false });
  });

  it('docks nothing for Play along while it is off', () => {
    expect(useDockedWhere(false, true, true, [TOOL_ID.sync])).toEqual({
      lists: false,
      player: false,
    });
  });

  it('docks another switched-on tool while Play along is off', () => {
    expect(useDockedWhere(false, true, true, [TOOL_ID.sync], true)).toEqual({
      lists: true,
      player: false,
    });
  });

  it('docks nothing for a tool that is switched off', () => {
    expect(
      useDockedWhere(false, false, true, [TOOL_ID.drone], true).lists,
    ).toBe(false);
  });

  it('still docks a song while Play along is off', () => {
    expect(useDockedWhere(true, true, true, [TOOL_ID.sync]).lists).toBe(true);
  });

  it('docks nothing before the screen settles', () => {
    expect(useDockedWhere(true, true, false)).toEqual({
      lists: false,
      player: false,
    });
  });
});
