import type { AbsentTool } from '@kitbag/core-state';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { TOOL_ID } from './toolRoutes.ts';
import { absentPlayers, setDevAbsentKinds } from './absentPlayers.ts';
import { toolIdOfPlayer } from './playerTools.ts';

const absentTool = (toolId: string, name: string) =>
  ({
    tool: { toolId, name, installedManifest: null },
    data: { items: 1 },
  }) as unknown as AbsentTool;

beforeEach(() => {
  vi.stubGlobal('__DEV__', false);
});

describe('the song kinds an absent tool stops from playing', () => {
  it('maps Songs to single songs and Stem songs to stem songs, by tool name', () => {
    expect(
      absentPlayers([
        absentTool(TOOL_ID.library, 'Songs'),
        absentTool(TOOL_ID.stems, 'Stem songs'),
      ]),
    ).toEqual([
      { kind: 'song', tool: 'Songs' },
      { kind: 'stems', tool: 'Stem songs' },
    ]);
  });

  it('ignores absent tools that play no songs', () => {
    expect(absentPlayers([absentTool(TOOL_ID.tuner, 'Tuner')])).toEqual([]);
  });
});

describe('the tool page a song kind opens', () => {
  it('is the tool that plays that kind', () => {
    expect(toolIdOfPlayer('song')).toBe(TOOL_ID.library);
    expect(toolIdOfPlayer('stems')).toBe(TOOL_ID.stems);
  });
});

describe('the dev override of absent song kinds', () => {
  afterEach(() => {
    setDevAbsentKinds('');
    vi.unstubAllGlobals();
  });

  it('adds the listed kinds in a dev build, skipping unknown ones', () => {
    vi.stubGlobal('__DEV__', true);
    setDevAbsentKinds('stems,bogus');
    expect(absentPlayers([])).toEqual([{ kind: 'stems', tool: 'Stem songs' }]);
  });

  it('keeps a kind that is really absent once', () => {
    vi.stubGlobal('__DEV__', true);
    setDevAbsentKinds('stems,song');
    expect(absentPlayers([absentTool(TOOL_ID.stems, 'Stem songs')])).toEqual([
      { kind: 'stems', tool: 'Stem songs' },
      { kind: 'song', tool: 'Songs' },
    ]);
  });

  it('clears with an empty list', () => {
    vi.stubGlobal('__DEV__', true);
    setDevAbsentKinds('stems');
    setDevAbsentKinds('');
    expect(absentPlayers([])).toEqual([]);
  });

  it('is ignored outside a dev build', () => {
    vi.stubGlobal('__DEV__', false);
    setDevAbsentKinds('stems');
    expect(absentPlayers([])).toEqual([]);
  });
});
